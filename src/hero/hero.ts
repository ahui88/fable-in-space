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
import { CombatInput, type CombatIntent } from "./combatInput";
import { JumpAssist } from "./jumpAssist";

const UP = new Vector3(0, 1, 0);
const DOWN = new Vector3(0, -1, 0);

export type HeroState = "grounded" | "airborne";

export class Hero {
  /** Visual root, placed at the hero's feet. The camera follows this. */
  readonly root: TransformNode;
  state: HeroState = "airborne";
  isSprinting = false;
  /** Called on every tick with what the player wants to do in combat (blade, blaster, power). */
  onCombatIntent: (intent: CombatIntent) => void = () => {};
  /** Horizontal speed in m/s (for the HUD and, later, animation blending). */
  speed = 0;

  private controller: PhysicsCharacterController;
  private body: TransformNode;
  private facingYaw = 0;
  /** Facing at the end of the previous tick (used for smoothing, like prevFeet). */
  private prevYaw = 0;
  private spawn: Vector3;
  private gravity: Vector3;
  /** Turns buttons into combat intentions, depending on the stance. */
  private combatInput = new CombatInput(TUNING.combat);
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
    this.controller.maxAcceleration = 400;
    // How hard the hero shoves dynamic objects like crates.
    this.controller.characterStrength = 600;

    // ── Visual: a placeholder space-suited hero ──
    this.root = new TransformNode("heroRoot", scene);
    this.body = new TransformNode("heroBody", scene);
    this.body.parent = this.root;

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
      m.parent = this.body;
      m.isPickable = false;
      shadows.addShadowCaster(m);
    }

    this.syncVisual();
    this.prevFeet.copyFrom(this.currFeet); // no "previous tick" yet
  }

  /** Feet position in world space. */
  get position(): Vector3 {
    return this.root.position;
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
    const intent = this.combatInput.tick(dt, {
      attackPressed: input.wasPressedThisTick("attack"),
      attackHeld: input.isHeld("attack"),
      aimHeld: input.isHeld("aim"),
      power1Pressed: input.wasPressedThisTick("power1"),
    });
    this.aiming = intent.stance === "aim";
    this.isSprinting = input.isHeld("sprint") && !this.aiming; // aiming cancels sprint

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

    let targetSpeed: number = h.walkSpeed;
    if (this.aiming) targetSpeed = h.aimMoveSpeed;
    else if (this.isSprinting && axis.y > 0) targetSpeed = h.sprintSpeed;
    const desired = moveDir.scale(targetSpeed);

    // 3. Ease toward the desired velocity (snappy on the ground, floaty in the air).
    const accel = onGround ? h.groundAcceleration : h.airAcceleration;
    const t = 1 - Math.exp(-accel * dt);
    this.smoothedMove.x += (desired.x - this.smoothedMove.x) * t;
    this.smoothedMove.z += (desired.z - this.smoothedMove.z) * t;

    const current = this.controller.getVelocity();
    let next: Vector3;

    const jumpNow = this.jumpAssist.tick(dt, onGround, input.wasPressedThisTick("jump"));
    if (jumpNow) {
      // Jump: keep horizontal motion, set an upward launch speed.
      next = new Vector3(this.smoothedMove.x, h.jumpSpeed, this.smoothedMove.z);
      this.jumpGroundIgnore = h.jumpGroundIgnoreTime;
    } else if (onGround) {
      // Let the solver bend our motion along slopes and stairs.
      next = this.controller.calculateMovement(
        dt,
        moving ? moveDir.normalize() : forward,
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
      next.addInPlace(this.gravity.scale(dt));
    }
    this.controller.setVelocity(next);
    this.controller.integrate(dt, support, this.gravity);

    // 4. Turn smoothly: toward the crosshair while aiming (so moving sideways is
    //    a strafe), otherwise toward the direction of travel.
    this.prevYaw = this.facingYaw;
    if (this.aiming) {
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
  }

  respawn(): void {
    this.controller.setPosition(this.spawn.clone());
    this.controller.setVelocity(Vector3.Zero());
    this.smoothedMove.setAll(0);
    this.jumpAssist.reset();
    this.combatInput.reset();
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

/** Interpolate between two angles the short way around the circle. */
function lerpAngle(a: number, b: number, t: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
