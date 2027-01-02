// ─────────────────────────────────────────────────────────────────────────────
// CHASE CAMERA — third-person, over-the-shoulder.
//
// The mouse turns the camera (yaw = left/right, pitch = up/down). The camera
// sits behind the hero and slightly to the right, so the screen center —
// where your crosshair will be for blasters — is never blocked by your body.
//
// If a wall gets between the hero and the camera, a physics ray detects it
// and pulls the camera in front of the wall, so you never see through walls.
//
// Aiming doesn't switch cameras. There is one camera and one number, aimBlend,
// that slides from 0 (normal) to 1 (aiming). Distance, shoulder, zoom and mouse
// speed all follow that number, so they always move together and can turn back
// halfway if you let go early.
// ─────────────────────────────────────────────────────────────────────────────

import { UniversalCamera, Vector3, type Scene } from "../core/babylon";
import { TUNING } from "../config/tuning";
import { clamp, lerp, moveToward, smoothstep } from "../core/math";
import type { Input } from "../core/input";
import { WorldRays } from "../core/physics";

/** Meters the camera keeps from walls. */
const WALL_GAP = 0.25;

/** A picture somebody composed, instead of following the hero. */
export interface Shot {
  from: Vector3;
  to: Vector3;
  /** Radians. Small: a long lens, for faces. Left out: the usual one. */
  fov?: number;
}

export class ChaseCamera {
  readonly camera: UniversalCamera;
  /** Left/right look angle in radians. 0 = looking toward +Z. */
  yaw = 0;
  /** Up/down look angle in radians. Positive = looking down. */
  pitch = 0.25;

  private pivot = new Vector3();
  private rays: WorldRays;
  private hasPivot = false;
  /** 0 = normal view, 1 = fully aiming. */
  private aimBlend = 0;
  /** Current extra field of view from sprinting. */
  private sprintFov = 0;
  /** 0..1, set by hits and fading by itself. */
  private shake = 0;
  private shakeTime = 0;
  /** People who ask their system for less motion get no shake. */
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)");

  /** Turning toward a point by itself (touch only). */
  private turning: { at: Vector3; left: number } | null = null;

  /** A fixed view for a conversation, and how far we've moved into it (0..1). */
  private shot: Shot | null = null;
  private shotBlend = 0;
  /** 1 = as designed. The player's own choice, from the settings. */
  lookSpeed = 1;
  invertY = false;
  /** 0..1, from the settings. */
  shakiness = 1;

  constructor(private readonly scene: Scene) {
    this.rays = new WorldRays(scene);
    this.camera = new UniversalCamera("chaseCam", new Vector3(0, 3, -6), scene);
    this.camera.minZ = 0.05;
    this.camera.maxZ = 2000;
    this.camera.fov = TUNING.camera.fov;
    this.camera.inputs.clear(); // we drive it ourselves — no built-in controls
  }

  /** Glide to a fixed view, or back behind the hero with null. */
  setShot(shot: Shot | null, cut = false): void {
    if (shot) this.shot = shot;
    this.wantsShot = shot !== null;
    if (cut) this.shotBlend = shot ? 1 : 0;
  }
  private wantsShot = false;

  get hasShot(): boolean {
    return this.wantsShot;
  }

  /** The hero is suddenly somewhere else: be there too, don't glide. */
  jump(yaw: number): void {
    this.yaw = yaw;
    this.pitch = 0.12;
    this.hasPivot = false;
  }

  /** Turn to look at a point, over a few frames. */
  turnTo(at: Vector3, seconds: number): void {
    this.turning = { at: at.clone(), left: seconds };
  }

  /**
   * Apply mouse movement to the look angles.
   * @param slow below 1: turn slower (a finger near an enemy)
   */
  handleInput(input: Input, frameSeconds: number, slow = 1): void {
    const c = TUNING.camera;
    const { dx, dy } = input.consumeMouseDelta(frameSeconds);
    const sensitivity = c.mouseSensitivity * lerp(1, c.aim.sensitivityMultiplier, this.aimBlend) * slow * this.lookSpeed;
    if (dx !== 0 || dy !== 0) {
      this.turning = null; // the player's own thumb always wins
      this.sinceLook = 0;
      this.levelPitch = null;
    } else this.sinceLook += frameSeconds;
    if (this.turning) {
      const t = this.turning;
      // Worked out again every frame: the camera itself is sliding over the hero's shoulder meanwhile.
      const to = t.at.subtract(this.camera.position);
      const turn = Math.atan2(to.x, to.z) - this.yaw;
      const share = Math.min(1, frameSeconds * 14);
      this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * share;
      this.pitch += (-Math.atan2(to.y, Math.hypot(to.x, to.z)) - this.pitch) * share;
      t.left -= frameSeconds;
      if (t.left <= 0) this.turning = null;
    }
    this.yaw += dx * sensitivity;
    this.pitch = clamp(this.pitch + (this.invertY ? -dy : dy) * sensitivity, c.minPitch, c.maxPitch);
  }

  /** Shake the view: 0.1 is a nudge, 1 is an explosion. */
  addShake(amount: number): void {
    this.shake = Math.max(this.shake, Math.min(1, amount));
  }

  /** Where the crosshair points (length 1). Shaking never affects your aim. */
  get lookDirection(): Vector3 {
    return direction(this.yaw, this.pitch);
  }

  /** 0..1: how far it has moved in on somebody's face. */
  get closeness(): number {
    return this.shot?.fov ? this.shotBlend : 0;
  }

  /** Where it is, in the world. */
  get at(): Vector3 {
    return this.camera.position;
  }

  /** Move the camera to follow a target (the hero's feet position). */
  follow(targetFeet: Vector3, dt: number, sprinting: boolean, aiming: boolean): void {
    const c = TUNING.camera;

    // 0. Slide aimBlend toward its goal at a steady pace, then ease it so the
    //    camera starts and stops gently instead of jerking.
    const blendTime = aiming ? c.aim.blendInTime : c.aim.blendOutTime;
    this.aimBlend = moveToward(this.aimBlend, aiming ? 1 : 0, dt / blendTime);
    const aim = smoothstep(this.aimBlend);
    const distance = lerp(c.distance, c.aim.distance, aim);
    const shoulderOffset = lerp(c.shoulderOffset, c.aim.shoulderOffset, aim);

    this.lookDownstairs(targetFeet, dt, aiming);

    // 1. Smoothly track a point at head height.
    const desiredPivot = targetFeet.add(new Vector3(0, c.pivotHeight, 0));
    if (!this.hasPivot) {
      this.pivot.copyFrom(desiredPivot);
      this.hasPivot = true;
    } else {
      const t = 1 - Math.exp(-c.followSharpness * dt);
      Vector3.LerpToRef(this.pivot, desiredPivot, t, this.pivot);
    }

    // 2. Work out where the camera wants to be.
    const lookDir = this.lookDirection;
    const right = new Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    // 3. Camera collision, in two moves: first sideways to the shoulder, then back.
    //    Going straight from the head to the camera would, near a wall, pull the
    //    view behind the hero's head and block the crosshair. This way the camera
    //    ends up at the shoulder instead, looking past the hero.
    const shoulder = this.sweep(this.pivot, right, shoulderOffset);
    const desiredPos = this.sweep(shoulder, lookDir.scale(-1), distance);

    this.camera.position.copyFrom(desiredPos);
    this.shake = Math.max(0, this.shake - TUNING.camera.shakeFade * dt);
    this.shakeTime += dt;
    // Squared, so small shakes stay subtle; two sine waves that never quite line up look random.
    const s = this.calm.matches ? 0 : this.shake * this.shake * TUNING.camera.shakeAngle * this.shakiness;
    const wobbleX = Math.sin(this.shakeTime * 71) * s;
    const wobbleY = Math.sin(this.shakeTime * 89 + 1) * s;
    this.camera.setTarget(desiredPos.add(direction(this.yaw + wobbleX, this.pitch + wobbleY)));

    // 4. Zoom in while aiming; a touch of extra field of view while sprinting sells the speed.
    this.sprintFov += ((sprinting ? c.sprintFovBoost : 0) - this.sprintFov) * (1 - Math.exp(-6 * dt));
    let fov = lerp(c.fov + this.sprintFov, c.aim.fov, aim);
    // A phone held upright: look wider, or you'd see only a thin slice of the world.
    const shape = this.scene.getEngine().getAspectRatio(this.camera);
    this.shotBlend = moveToward(this.shotBlend, this.wantsShot ? 1 : 0, dt / 0.55);
    if (this.shot && this.shotBlend > 0) {
      const t = smoothstep(this.shotBlend);
      const ahead = this.camera.position.add(this.lookDirection.scale(4));
      Vector3.LerpToRef(this.camera.position, this.shot.from, t, this.camera.position);
      this.camera.setTarget(Vector3.Lerp(ahead, this.shot.to, t));
      if (this.shot.fov) fov = lerp(fov, this.shot.fov, t);
    }
    this.camera.fov = shape < 1 ? 2 * Math.atan(Math.tan(fov / 2) * Math.min(1.7, 1 / shape)) : fov;
  }

  /** Going down stairs, the steps behind you would block the view. So look down a little, and up again afterwards. */
  private lookDownstairs(feet: Vector3, dt: number, aiming: boolean): void {
    const down = this.lastFeet.y - feet.y;
    const along = Math.hypot(feet.x - this.lastFeet.x, feet.z - this.lastFeet.z);
    this.lastFeet.copyFrom(feet);
    if (dt <= 0) return;
    const isOnStairs = along > 0.01 && down > along * 0.35 && down < along * 1.1;
    this.descending = clamp(this.descending + (isOnStairs ? dt : -dt * 1.5), 0, 0.3);
    if (aiming || this.sinceLook < 0.5) return;
    const { downstairsPitch, downstairsSpeed } = TUNING.camera;
    if (this.descending > 0.12 && isOnStairs && this.pitch < downstairsPitch) {
      this.levelPitch ??= this.pitch;
      this.pitch += (downstairsPitch - this.pitch) * (1 - Math.exp(-downstairsSpeed * dt));
    } else if (this.levelPitch !== null && this.descending === 0) {
      this.pitch += (this.levelPitch - this.pitch) * (1 - Math.exp(-downstairsSpeed * 0.6 * dt));
      if (Math.abs(this.levelPitch - this.pitch) < 0.01) this.levelPitch = null;
    }
  }
  private readonly lastFeet = new Vector3();
  private descending = 0;
  private sinceLook = 9;
  /** How he looked before the stairs. */
  private levelPitch: number | null = null;

  /** Move from a point in a direction (length 1), stopping a little before anything solid. */
  private sweep(from: Vector3, direction: Vector3, length: number): Vector3 {
    // Look slightly past the goal, so the camera also keeps its distance from a wall just behind it.
    const wall = this.rays.cast(from, from.add(direction.scale(length + WALL_GAP)));
    return from.add(direction.scale(wall ? clamp(wall.distance - WALL_GAP, 0, length) : length));
  }
}

function direction(yaw: number, pitch: number): Vector3 {
  return new Vector3(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
}
