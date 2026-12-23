// ─────────────────────────────────────────────────────────────────────────────
// HERO — the player character.
//
// Two halves that are kept separate on purpose:
//   1. The *physics body*: an invisible capsule driven by Havok's character
//      controller. It handles slopes, stairs, walls and gravity.
//   2. The *visual*: the meshes you see. They simply follow the capsule.
// In Milestone 2 the visual becomes an animated, modular character model —
// and none of the movement code below needs to change.
// ─────────────────────────────────────────────────────────────────────────────

import {
  CharacterSupportedState,
  Color3,
  MeshBuilder,
  PhysicsCharacterController,
  Quaternion,
  StandardMaterial,
  TransformNode,
  Vector3,
  type CharacterSurfaceInfo,
  type Scene,
  type ShadowGenerator,
} from "../core/babylon";
import { TUNING } from "../config/tuning";
import type { Input } from "../core/input";
import { lerpAngle } from "../core/math";
import { LAYER } from "../core/physics";
import { CombatInput, type CombatIntent } from "./combatInput";
import { JumpAssist } from "./jumpAssist";
import { WeaponView, type WeaponPose } from "./weaponView";

const UP = new Vector3(0, 1, 0);
const DOWN = new Vector3(0, -1, 0);

export type HeroState = "grounded" | "airborne";

/** Everything the fighting side needs to know about this tick. */
export interface FightContext {
  intent: CombatIntent;
  dodgePressed: boolean;
  onGround: boolean;
  /** Direction the player is steering (length 1), or zero. */
  steer: Vector3;
  cameraYaw: number;
  facingYaw: number;
  feet: Vector3;
}

/** How fighting changes the hero's movement on this tick. */
export interface FightMotion {
  /** Replaces walking (a lunge, a roll, standing still mid-swing). Null = move normally. */
  velocity: Vector3 | null;
  /** Turn quickly to face this way. Null = face normally. */
  faceYaw: number | null;
  canJump: boolean;
  /** In the air: 1 falls normally, 0 hangs in place. A negative number is a fixed speed downward, in m/s. */
  fall: number;
  /** Knocked out: not aiming, sprinting or anything else. */
  isDown: boolean;
}

/** The fighting half of the hero (combat/heroFighter.ts). */
export interface Fighter {
  tick(dt: number, ctx: FightContext): FightMotion;
  readonly pose: WeaponPose;
  respawned(): void;
}

export class Hero {
  /** Visual root, placed at the hero's feet. The camera follows this. */
  readonly root: TransformNode;
  state: HeroState = "airborne";
  isSprinting = false;
  /** Called on every tick with what the player wants to do in combat (blade, blaster, power). */
  onCombatIntent: (intent: CombatIntent) => void = () => {};
  fighter: Fighter | null = null;
  /** Horizontal speed in m/s (for the HUD and, later, animation blending). */
  speed = 0;

  private controller: PhysicsCharacterController;
  private body: TransformNode;
  /** Sits at the hero's middle, so rolls and falls turn around it. */
  private pose: TransformNode;
  private weapons: WeaponView;
  private wasPushed = false;
  private facingYaw = 0;
  /** Facing at the end of the previous tick (used for smoothing, like prevFeet). */
  private prevYaw = 0;
  private spawn: Vector3;
  private gravity: Vector3;
  /** Turns buttons into combat intentions, depending on the stance. */
  private combatInput = new CombatInput();
  private aiming = false;
  /** Coyote time + jump buffering: decides when a jump actually fires. */
  private jumpAssist = new JumpAssist(TUNING.hero);
  /** Seconds left during which ground contact is ignored right after a jump. */
  private jumpGroundIgnore = 0;
  private smoothedMove = new Vector3();
  /** Feet position after the previous tick and after the latest tick (used for smoothing). */
  private prevFeet = new Vector3();
  private currFeet = new Vector3();

  constructor(scene: Scene, spawn: Vector3, shadows: ShadowGenerator) {
    const h = TUNING.hero;
    this.spawn = spawn.clone();
    this.gravity = new Vector3(0, -TUNING.world.gravity, 0);

    // ── Physics capsule ──
    this.controller = new PhysicsCharacterController(
      spawn.clone(),
      { capsuleHeight: h.height, capsuleRadius: h.radius },
      scene,
    );
    this.controller.maxStepHeight = h.maxStepHeight;
    this.controller.maxSlopeCosine = Math.cos((50 * Math.PI) / 180); // walkable up to 50°
    // We smooth acceleration ourselves (see update), so let the solver apply it fully.
    this.controller.acceleration = 1;
    this.controller.maxAcceleration = 2000;
    this.controller.maxCharacterSpeedForSolver = 30; // rolls and lunges are faster than the default limit of 10
    this.controller.shape.filterMembershipMask = LAYER.fighter;
    this.controller.shape.filterCollideMask = LAYER.world | LAYER.crate;
    // How hard the hero shoves dynamic objects like crates.
    this.controller.characterStrength = 600;

    // ── Visual: a placeholder space-suited hero ──
    this.root = new TransformNode("heroRoot", scene);
    this.body = new TransformNode("heroBody", scene);
    this.body.parent = this.root;
    this.pose = new TransformNode("heroPose", scene);
    this.pose.parent = this.body;
    this.pose.position.y = h.height / 2;
    const parts = new TransformNode("heroParts", scene);
    parts.parent = this.pose;
    parts.position.y = -h.height / 2;

    const suit = mat(scene, "suitMat", new Color3(0.82, 0.84, 0.9));
    const trim = mat(scene, "trimMat", new Color3(0.95, 0.55, 0.2));
    const visor = mat(scene, "visorMat", new Color3(0.1, 0.8, 1.0), true);
    const pack = mat(scene, "packMat", new Color3(0.25, 0.27, 0.35));

    const torso = MeshBuilder.CreateCapsule("heroTorso", { height: h.height - 0.35, radius: h.radius }, scene);
    torso.position.y = (h.height - 0.35) / 2;
    torso.material = suit;

    const helmet = MeshBuilder.CreateSphere("heroHelmet", { diameter: 0.5, segments: 16 }, scene);
    helmet.position.y = h.height - 0.22;
    helmet.material = suit;

    // The visor shows which way the hero is facing (+Z is "forward").
    const visorMesh = MeshBuilder.CreateBox("heroVisor", { width: 0.34, height: 0.14, depth: 0.12 }, scene);
    visorMesh.position = new Vector3(0, h.height - 0.2, 0.2);
    visorMesh.material = visor;

    const belt = MeshBuilder.CreateTorus("heroBelt", { diameter: h.radius * 2 + 0.02, thickness: 0.07 }, scene);
    belt.position.y = 0.85;
    belt.material = trim;

    const backpack = MeshBuilder.CreateBox("heroPack", { width: 0.42, height: 0.55, depth: 0.2 }, scene);
    backpack.position = new Vector3(0, 1.15, -0.33);
    backpack.material = pack;

    const thrusterL = MeshBuilder.CreateCylinder("heroThrusterL", { height: 0.12, diameter: 0.1 }, scene);
    thrusterL.position = new Vector3(-0.12, 0.85, -0.36);
    thrusterL.material = visor;
    const thrusterR = thrusterL.clone("heroThrusterR");
    thrusterR.position.x = 0.12;

    for (const m of [torso, helmet, visorMesh, belt, backpack, thrusterL, thrusterR]) {
      m.parent = parts;
      m.isPickable = false;
      shadows.addShadowCaster(m);
    }

    this.weapons = new WeaponView(scene, parts);

    this.syncVisual();
    this.prevFeet.copyFrom(this.currFeet); // no "previous tick" yet
  }

  /** Feet position in world space. */
  get position(): Vector3 {
    return this.root.position;
  }

  /** Feet position at the latest tick. Gameplay uses this; the drawn position is slightly behind it. */
  get feet(): Vector3 {
    return this.currFeet;
  }

  /** A push from outside, such as being hit. */
  shove(velocity: Vector3): void {
    this.smoothedMove.addInPlace(velocity);
  }

  /** True while the blaster is raised. */
  get isAiming(): boolean {
    return this.aiming;
  }

  /**
   * Advance the hero by one physics step.
   * @param cameraYaw which way the camera is looking (radians), so "W" means "away from the camera".
   */
  physicsStep(dt: number, input: Input, cameraYaw: number): void {
    if (dt <= 0) return;
    const h = TUNING.hero;

    // 0. What does the player want? The stance comes first: it changes how we move.
    const intent = this.combatInput.tick({
      attackPressed: input.wasPressedThisTick("attack"),
      attackHeld: input.isHeld("attack"),
      aimHeld: input.isHeld("aim"),
      power1Pressed: input.wasPressedThisTick("power1"),
    });

    // 1. Is there ground under us?
    const support: CharacterSurfaceInfo = this.controller.checkSupport(dt, DOWN);
    this.jumpGroundIgnore = Math.max(0, this.jumpGroundIgnore - dt);
    const onGround =
      support.supportedState === CharacterSupportedState.SUPPORTED && this.jumpGroundIgnore <= 0;
    this.state = onGround ? "grounded" : "airborne";

    // 2. Turn WASD into a world-space direction relative to the camera.
    const axis = input.getMoveAxis();
    const forward = new Vector3(Math.sin(cameraYaw), 0, Math.cos(cameraYaw));
    const right = new Vector3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
    const moveDir = forward.scale(axis.y).addInPlace(right.scale(axis.x));
    const moving = moveDir.lengthSquared() > 0.0001;

    const steer = moving ? moveDir.normalizeToNew() : Vector3.Zero();

    const motion: FightMotion = this.fighter?.tick(dt, {
      intent,
      dodgePressed: input.wasPressedThisTick("dodge"),
      onGround,
      steer,
      cameraYaw,
      facingYaw: this.facingYaw,
      feet: this.currFeet,
    }) ?? { velocity: null, faceYaw: null, canJump: true, fall: 1, isDown: false };
    this.aiming = intent.stance === "aim" && !motion.isDown;
    this.isSprinting = input.isHeld("sprint") && !this.aiming && !motion.velocity; // aiming and attacking cancel sprint

    let targetSpeed: number = h.walkSpeed;
    if (this.aiming) targetSpeed = h.aimMoveSpeed;
    else if (this.isSprinting && axis.y > 0) targetSpeed = h.sprintSpeed;
    const desired = moveDir.scale(targetSpeed);

    // 3. Ease toward the desired velocity (snappy on the ground, floaty in the air).
    const accel = onGround ? h.groundAcceleration : h.airAcceleration;
    const t = 1 - Math.exp(-accel * dt);
    this.smoothedMove.x += (desired.x - this.smoothedMove.x) * t;
    this.smoothedMove.z += (desired.z - this.smoothedMove.z) * t;
    if (motion.velocity) {
      this.smoothedMove.copyFrom(motion.velocity);
    } else if (this.wasPushed && this.smoothedMove.length() > h.walkSpeed) {
      this.smoothedMove.normalize().scaleInPlace(h.walkSpeed); // don't slide on after a roll or lunge
    }
    this.wasPushed = motion.velocity !== null;

    const current = this.controller.getVelocity();
    let next: Vector3;

    const jumpNow = this.jumpAssist.tick(dt, onGround, input.wasPressedThisTick("jump"), motion.canJump);
    if (jumpNow) {
      // Jump: keep horizontal motion, set an upward launch speed.
      next = new Vector3(this.smoothedMove.x, h.jumpSpeed, this.smoothedMove.z);
      this.jumpGroundIgnore = h.jumpGroundIgnoreTime;
    } else if (onGround) {
      // Let the solver bend our motion along slopes and stairs.
      next = this.controller.calculateMovement(
        dt,
        this.smoothedMove.lengthSquared() > 0.01 ? this.smoothedMove.normalizeToNew() : forward,
        support.averageSurfaceNormal,
        current,
        support.averageSurfaceVelocity,
        this.smoothedMove,
        UP,
      );
      // Keep the hero glued to downward slopes instead of launching off them.
      if (next.y > 0.001) {
        const len = next.length();
        next.normalizeFromLength(len);
        const horizLen = len / Math.max(0.2, support.averageSurfaceNormal.dot(UP));
        next = Vector3.Cross(Vector3.Cross(support.averageSurfaceNormal, next), UP).scale(horizLen);
      }
    } else {
      // In the air: horizontal steering + gravity.
      next = new Vector3(this.smoothedMove.x, current.y, this.smoothedMove.z);
      if (motion.fall < 0) next.y = motion.fall;
      else {
        next.addInPlace(this.gravity.scale(dt * motion.fall));
        if (motion.fall < 1) next.y = Math.max(0, next.y) * 0.9 + Math.min(0, next.y) * motion.fall; // hang
      }
    }
    this.controller.setVelocity(next);
    this.controller.integrate(dt, support, this.gravity);

    // 4. Turn smoothly: toward the crosshair while aiming (so moving sideways is
    //    a strafe), otherwise toward the direction of travel.
    this.prevYaw = this.facingYaw;
    if (motion.faceYaw !== null) {
      this.facingYaw = lerpAngle(this.facingYaw, motion.faceYaw, 1 - Math.exp(-h.aimTurnSpeed * dt));
    } else if (motion.velocity || motion.isDown) {
      // busy: keep facing the same way
    } else if (this.aiming) {
      this.facingYaw = lerpAngle(this.facingYaw, cameraYaw, 1 - Math.exp(-h.aimTurnSpeed * dt));
    } else if (moving) {
      const targetYaw = Math.atan2(moveDir.x, moveDir.z);
      this.facingYaw = lerpAngle(this.facingYaw, targetYaw, 1 - Math.exp(-h.turnSpeed * dt));
    }
    this.speed = Math.hypot(next.x, next.z);

    // 5. Fell off the world? Respawn.
    if (this.controller.getPosition().y < TUNING.world.killPlaneY) this.respawn();

    this.syncVisual();
    this.onCombatIntent(intent);
  }

  /**
   * Smooth the visual between ticks. Call once per drawn frame.
   *
   * Gameplay moves in 1/60 s ticks, but a 144 Hz screen draws ~2.4 frames per
   * tick. Without this, the hero stands still for a frame or two and then hops.
   * So we draw the hero partway between the last two ticks. The picture runs
   * up to one tick (16.7 ms) behind the gameplay, which nobody can see.
   *
   * @param alpha 0..1, how far we are from the previous tick to the latest one
   *              (returned by FixedTickLoop.advance).
   */
  renderInterpolated(alpha: number): void {
    Vector3.LerpToRef(this.prevFeet, this.currFeet, alpha, this.root.position);
    this.body.rotationQuaternion = Quaternion.RotationAxis(UP, lerpAngle(this.prevYaw, this.facingYaw, alpha));
    if (this.fighter) {
      const p = this.fighter.pose;
      this.pose.rotation.x = p.roll;
      this.pose.position.y = TUNING.hero.height / 2 - p.crouch;
      this.weapons.show(p, this.aiming);
    }
  }

  /** Gameplay is frozen for a moment (hit-stop): stand exactly still. */
  holdStill(): void {
    this.prevFeet.copyFrom(this.currFeet);
    this.prevYaw = this.facingYaw;
  }

  respawn(): void {
    this.controller.setPosition(this.spawn.clone());
    this.controller.setVelocity(Vector3.Zero());
    this.smoothedMove.setAll(0);
    this.jumpAssist.reset();
    this.combatInput.reset();
    this.fighter?.respawned();
    this.syncVisual();
    this.prevFeet.copyFrom(this.currFeet); // don't smooth across a teleport
  }

  /** Put the visual meshes where the physics capsule is. */
  private syncVisual(): void {
    const center = this.controller.getPosition();
    // The controller keeps a thin "skin" gap above surfaces; lower the visual by that much so feet touch the floor.
    const skin = this.controller.keepDistance * 2;
    this.prevFeet.copyFrom(this.currFeet);
    this.currFeet.set(center.x, center.y - TUNING.hero.height / 2 - skin, center.z);
    this.root.position.copyFrom(this.currFeet);
    this.body.rotationQuaternion = Quaternion.RotationAxis(UP, this.facingYaw);
  }
}

function mat(scene: Scene, name: string, color: Color3, emissive = false): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = color;
  m.specularColor = new Color3(0.3, 0.3, 0.35);
  // A little self-illumination so the hero never disappears into shadow.
  m.emissiveColor = emissive ? color : color.scale(0.12);
  return m;
}
