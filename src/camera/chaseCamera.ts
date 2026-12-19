// ─────────────────────────────────────────────────────────────────────────────
// CHASE CAMERA — third-person, over-the-shoulder.
//
// The mouse turns the camera (yaw = left/right, pitch = up/down). The camera
// sits behind the hero and slightly to the right, so the screen center —
// where your crosshair will be for blasters — is never blocked by your body.
//
// If a wall gets between the hero and the camera, a physics ray detects it
// and pulls the camera in front of the wall, so you never see through walls.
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

  constructor(scene: Scene) {
    this.scene = scene;
    this.camera = new UniversalCamera("chaseCam", new Vector3(0, 3, -6), scene);
    this.camera.minZ = 0.05;
    this.camera.maxZ = 2000;
    this.camera.fov = TUNING.camera.fov;
    this.camera.inputs.clear(); // we drive it ourselves — no built-in controls
  }

  /** Apply mouse movement to the look angles. */
  handleInput(input: Input): void {
    const c = TUNING.camera;
    const { dx, dy } = input.consumeMouseDelta();
    this.yaw += dx * c.mouseSensitivity;
    this.pitch = clamp(this.pitch + dy * c.mouseSensitivity, c.minPitch, c.maxPitch);
  }

  /** Move the camera to follow a target (the hero's feet position). */
  follow(targetFeet: Vector3, dt: number, sprinting: boolean): void {
    const c = TUNING.camera;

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
    const shoulder = this.pivot.add(right.scale(c.shoulderOffset));
    let desiredPos = shoulder.subtract(lookDir.scale(c.distance));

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
    const targetFov = c.fov + (sprinting ? c.sprintFovBoost : 0);
    this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-6 * dt));
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
