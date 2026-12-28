// ─────────────────────────────────────────────────────────────────────────────
// HERO — the player character.
//
// Two halves that are kept separate on purpose:
//   1. The *physics body*: an invisible capsule driven by Havok's character
//      controller. It handles slopes, stairs, walls and gravity.
//   2. The *visual*: the animated model you see. It simply follows the capsule.
//      heroAnimator.ts picks the pose, heroModel.ts shows it.
// ─────────────────────────────────────────────────────────────────────────────

import type { Watched } from "../people/gaze";
import {
  CharacterSupportedState,
  PhysicsCharacterController,
  Quaternion,
  TransformNode,
  Vector3,
  type CharacterSurfaceInfo,
  type Scene,
} from "../core/babylon";
import { TUNING } from "../config/tuning";
import type { Input } from "../core/input";
import { lerpAngle } from "../core/math";
import { LAYER, WorldRays } from "../core/physics";
import { CombatInput, type CombatIntent } from "./combatInput";
import { JumpAssist } from "./jumpAssist";
import type { EmoteClip } from "../config/heroAnimData";
import { HeroAnimator, type FighterPose } from "./heroAnimator";
import type { HeroModel } from "./heroModel";

const UP = new Vector3(0, 1, 0);
const DOWN = new Vector3(0, -1, 0);

export type HeroState = "grounded" | "airborne";

/** Everything the fighting side needs to know about this tick. */
export interface FightContext {
  intent: CombatIntent;
  dodgePressed: boolean;
  parryPressed: boolean;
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
  readonly pose: FighterPose;
  /** The next click casts a power. */
  readonly wantsClick: boolean;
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
  /** Horizontal speed in m/s (for the HUD). */
  speed = 0;

  /** Among friends: weapons away, arms down. */
  isCalm = false;
  /** Set to turn on the spot toward something (a conversation). */
  lookYaw: number | null = null;
  /** A face to look at: whoever he talks to, or someone close by. World space. */
  watches: Vector3 | null = null;
  private emote: { clip: EmoteClip; seconds: number; length: number } | null = null;

  private controller: PhysicsCharacterController;
  readonly body: TransformNode;
  private animator: HeroAnimator;
  /** In the air because of a jump, not a ledge. */
  private hasJumped = false;
  private wasPushed = false;
  private wasOnGround = false;
  private rays: WorldRays;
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

  constructor(scene: Scene, spawn: Vector3, readonly model: HeroModel) {
    const h = TUNING.hero;
    this.spawn = spawn.clone();
    this.rays = new WorldRays(scene);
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
    this.controller.shape.filterCollideMask = LAYER.world | LAYER.crate | LAYER.person;
    // How hard the hero shoves dynamic objects like crates.
    this.controller.characterStrength = 600;

    // ── Visual ──
    this.root = new TransformNode("heroRoot", scene);
    this.body = new TransformNode("heroBody", scene);
    this.body.parent = this.root;
    model.root.parent = this.body;
    this.animator = new HeroAnimator((clip) => model.length(clip));

    this.syncVisual();
    this.prevFeet.copyFrom(this.currFeet); // no "previous tick" yet
  }

  /** Feet position in world space. */
  get position(): Vector3 {
    return this.root.position;
  }

  /** Where his eyes are: what people look at when they talk to him. */
  get eyes(): Vector3 {
    return this.eyesAt.copyFrom(this.root.position).addInPlaceFromFloats(0, 1.68 * this.model.person.root.scaling.y, 0);
  }
  private eyesAt = new Vector3();

  /** Which way he faces, in radians. */
  get facing(): number {
    return this.facingYaw;
  }

  /** Feet position at the latest tick. Gameplay uses this; the drawn position is slightly behind it. */
  get feet(): Vector3 {
    return this.currFeet;
  }

  /** A push from outside, such as being hit. */
  shove(velocity: Vector3): void {
    this.smoothedMove.addInPlace(velocity);
  }

  /** Play a gesture. Moving or fighting ends it. */
  gesture(clip: EmoteClip, seconds: number): void {
    if (this.state === "grounded") this.emote = { clip, seconds: 0, length: Math.max(seconds, this.model.length(clip) - 0.1) };
  }

  /** Sit down here, until he moves. The seat brings its own floor. */
  sit(at: Vector3, yaw: number): void {
    this.placeAt(at, yaw);
    this.emote = { clip: "Sit", seconds: 0, length: Infinity };
  }

  get isSitting(): boolean {
    return this.emote?.clip === "Sit";
  }

  /** Put the hero somewhere, facing a way. He wakes up here from now on. */
  placeAt(at: Vector3, yaw: number): void {
    this.spawn.copyFrom(at);
    this.facingYaw = this.prevYaw = yaw;
    this.emote = null;
    this.respawn();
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
    this.isHeld = false;
    const h = TUNING.hero;

    // 0. What does the player want? The stance comes first: it changes how we move.
    const intent = this.combatInput.tick({
      attackPressed: input.wasPressedThisTick("attack"),
      attackHeld: input.isHeld("attack"),
      aimHeld: input.isHeld("aim"),
      power1Pressed: input.wasPressedThisTick("power1"),
      power2Pressed: input.wasPressedThisTick("power2"),
      placing: this.fighter?.wantsClick ?? false,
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
      parryPressed: input.wasPressedThisTick("parry"),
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
      this.hasJumped = true;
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
      // Walking off the top of a slope is not a jump.
      if (!this.hasJumped && !motion.velocity) {
        next.y = Math.min(0, next.y);
        // Nor is stepping onto stairs that go down: stay on them.
        const drop = this.wasOnGround ? this.dropBelow(Math.hypot(next.x, next.z) * dt) : null;
        if (drop !== null) next.y = -Math.min(drop / dt, Math.hypot(next.x, next.z) * 1.2 + 2);
        this.wasOnGround = drop !== null;
      }
      if (motion.fall < 0) next.y = motion.fall;
      else {
        next.addInPlace(this.gravity.scale(dt * motion.fall));
        if (motion.fall < 1) next.y = Math.max(0, next.y) * 0.9 + Math.min(0, next.y) * motion.fall; // hang
      }
    }
    if (onGround) this.wasOnGround = !jumpNow;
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
    } else if (this.lookYaw !== null) {
      this.facingYaw = lerpAngle(this.facingYaw, this.lookYaw, 1 - Math.exp(-h.turnSpeed * dt));
    } else if (moving) {
      const targetYaw = Math.atan2(moveDir.x, moveDir.z);
      this.facingYaw = lerpAngle(this.facingYaw, targetYaw, 1 - Math.exp(-h.turnSpeed * dt));
    }
    this.speed = Math.hypot(next.x, next.z);

    // 5. Fell off the world? Respawn.
    if (this.controller.getPosition().y < TUNING.world.killPlaneY) this.respawn();

    this.syncVisual();
    this.onCombatIntent(intent);

    // 6. Which pose goes with all that? Steps follow the ground really covered, so nobody jogs into a wall.
    if (onGround && !jumpNow) this.hasJumped = false;
    const went = this.currFeet.subtract(this.prevFeet);
    if (this.emote) {
      this.emote.seconds += dt;
      if (moving || jumpNow || (!onGround && !this.isSitting) || this.aiming || motion.velocity || motion.isDown || this.emote.seconds >= this.emote.length) this.emote = null;
    }
    if (this.fighter) {
      const pose = this.fighter.pose;
      if (this.emote && !pose.action) pose.action = { kind: "emote", clip: this.emote.clip, seconds: this.emote.seconds };
      this.animator.tick(dt, {
        onGround: (onGround || this.wasOnGround) && !jumpNow,
        jumped: this.hasJumped,
        aiming: this.aiming,
        calm: this.isCalm,
        speed: Math.min(h.sprintSpeed, Math.hypot(went.x, went.z) / dt),
        direction: Math.atan2(went.x, went.z) - this.facingYaw,
      }, pose);
    }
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
   * @param pitch how far the camera looks down, in radians, so the hero aims there too
   */
  renderInterpolated(alpha: number, pitch: number): void {
    Vector3.LerpToRef(this.prevFeet, this.currFeet, alpha, this.root.position);
    this.body.rotationQuaternion = Quaternion.RotationAxis(UP, lerpAngle(this.prevYaw, this.facingYaw, alpha));
    if (this.fighter) {
      this.model.show(this.animator.between(alpha), pitch);
      this.model.showWeapons(this.fighter.pose, this.aiming, this.isCalm || this.emote !== null);
    }
  }

  /** His face, eyes and breath. Every drawn frame, after renderInterpolated. */
  perform(seconds: number, camera: Vector3): void {
    const dt = this.isHeld ? 0 : seconds; // hit-stop stops everything, breath too
    const { model, watches } = this;
    const action = this.fighter?.pose.action ?? null;
    this.show(action?.kind ?? null, this.fighter?.pose.sinceHurt ?? 9);
    const eyes = this.eyes;
    const seen = (at: Vector3): Watched => {
      const [x, y, z] = [at.x - eyes.x, at.y - eyes.y, at.z - eyes.z];
      const side = Math.atan2(x, z) - this.facingYaw;
      const flat = Math.max(0.3, Math.hypot(x, z));
      return { side: (-Math.atan2(Math.sin(side), Math.cos(side)) * 180) / Math.PI, up: (Math.atan2(y, flat) * 180) / Math.PI, distance: flat };
    };
    const look = watches ? seen(watches) : null;
    const from = seen(camera);
    model.actor.isListening = this.lookYaw !== null;
    // Nobody looks over his own shoulder while he walks.
    model.perform(dt, look && Math.abs(look.side) < 80 ? look : null, this.state === "grounded" && !action && !this.aiming && this.speed < 3, from.distance < 9 && Math.abs(from.side) < 115);
  }
  private lastAction: string | null = null;
  private isHeld = false;

  /** What a fight and a gesture do to his face. */
  private show(action: string | null, sinceHurt: number): void {
    const { actor } = this.model;
    const now = sinceHurt < 0.12 ? "hurt" : action === "emote" ? (this.emote?.clip ?? null) : action === "roll" || action === "swing" || action === "plunge" || action === "parry" ? "fight" : null;
    if (now === this.lastAction) return;
    this.lastAction = now;
    if (now === "hurt") actor.feel("pain", 1, 0.7);
    else if (now === "fight") actor.feel("effort", 1, 1.2);
    else if (now === "Dance") actor.feel("laugh", 1, 4);
    else if (now === "Nod") actor.feel("warm", 1, 2);
    else if (now === "Zombie") actor.feel("smug", 1.1, 3);
    else if (now) actor.feel("angry", 1.1, 2.5);
  }

  /** Gameplay is frozen for a moment (hit-stop): stand exactly still. */
  holdStill(): void {
    this.isHeld = true;
    this.prevFeet.copyFrom(this.currFeet);
    this.prevYaw = this.facingYaw;
    this.animator.holdStill();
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

  /** How far down the ground is right after this step, if that's a slope he can walk. */
  private dropBelow(step: number): number | null {
    if (step < 0.01) return null;
    const ahead = this.currFeet.add(new Vector3(this.smoothedMove.x, 0, this.smoothedMove.z).normalize().scaleInPlace(step));
    const hit = this.rays.cast(ahead.add(new Vector3(0, 0.3, 0)), ahead.add(new Vector3(0, -step * 1.3 - 0.3, 0)));
    return hit && hit.normal.y > 0.6 && hit.distance > 0.3 ? hit.distance - 0.3 : null;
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
