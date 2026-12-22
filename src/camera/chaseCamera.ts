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
// Aiming blends from the normal camera numbers to a second, closer set.
// ─────────────────────────────────────────────────────────────────────────────

import { PhysicsRaycastResult, UniversalCamera, Vector3, type PhysicsEngine, type Scene } from "../core/babylon";
import { TUNING } from "../config/tuning";
import type { Input } from "../core/input";

export class ChaseCamera {
  readonly camera: UniversalCamera;
  /** Left/right look angle in radians. 0 = looking toward +Z. */
  yaw = 0;
  /** Up/down look angle in radians. Positive = looking down. */
  pitch = 0.25;

  private scene: Scene;
  private pivot = new Vector3();
  private ray = new PhysicsRaycastResult();
  private hasPivot = false;
  /** Progress into the aim view: 0 = normal, 1 = fully zoomed. Moves at a steady rate. */
  private aimProgress = 0;
  /** Extra field of view from sprinting, smoothed. */
  private sprintFov = 0;

  constructor(scene: Scene) {
    this.scene = scene;
    this.camera = new UniversalCamera("chaseCam", new Vector3(0, 3, -6), scene);
    this.camera.minZ = 0.05;
    this.camera.maxZ = 2000;
    this.camera.fov = TUNING.camera.fov;
    this.camera.inputs.clear(); // we drive it ourselves — no built-in controls
  }

  /** How zoomed in we are, 0 to 1, eased so it starts and stops gently. */
  private get aimBlend(): number {
    const p = this.aimProgress;
    return p * p * (3 - 2 * p);
  }

  /** Apply mouse movement to the look angles. */
  handleInput(input: Input): void {
    const c = TUNING.camera;
    const { dx, dy } = input.consumeMouseDelta();
    const sensitivity = c.mouseSensitivity * lerp(1, c.aim.sensitivityScale, this.aimBlend);
    this.yaw += dx * sensitivity;
    this.pitch = clamp(this.pitch + dy * sensitivity, c.minPitch, c.maxPitch);
  }

  /** Move the camera to follow a target (the hero's feet position). */
  follow(targetFeet: Vector3, dt: number, sprinting: boolean, aiming: boolean): void {
    const c = TUNING.camera;

    // 0. Move toward the aim view, or back out of it.
    const progressStep = aiming ? dt / c.aim.blendInTime : -dt / c.aim.blendOutTime;
    this.aimProgress = clamp(this.aimProgress + progressStep, 0, 1);
    const aim = this.aimBlend;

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
    const lookDir = new Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      -Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch),
    );
    const right = new Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const shoulder = this.pivot.add(right.scale(lerp(c.shoulderOffset, c.aim.shoulderOffset, aim)));
    let desiredPos = shoulder.subtract(lookDir.scale(lerp(c.distance, c.aim.distance, aim)));

    // 3. Camera collision: if something is between the hero and the camera, move in.
    const engine = this.scene.getPhysicsEngine() as PhysicsEngine | null; // Havok = physics v2 engine
    if (engine) {
      engine.raycastToRef(this.pivot, desiredPos, this.ray);
      if (this.ray.hasHit) {
        const toHit = this.ray.hitPointWorld.subtract(this.pivot);
        const safeLen = Math.max(0.3, toHit.length() - 0.25);
        desiredPos = this.pivot.add(toHit.normalize().scale(safeLen));
      }
    }

    this.camera.position.copyFrom(desiredPos);
    this.camera.setTarget(desiredPos.add(lookDir));

    // 4. A touch of extra field of view while sprinting sells the speed.
    const sprintTarget = sprinting ? c.sprintFovBoost : 0;
    this.sprintFov += (sprintTarget - this.sprintFov) * (1 - Math.exp(-6 * dt));
    this.camera.fov = lerp(c.fov, c.aim.fov, aim) + this.sprintFov;
  }
}

/** The value `t` of the way from a to b (t = 0 gives a, t = 1 gives b). */
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
