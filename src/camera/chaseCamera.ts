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

import { PhysicsRaycastResult, UniversalCamera, Vector3, type PhysicsEngine, type Scene } from "../core/babylon";
import { TUNING } from "../config/tuning";
import { clamp, lerp, moveToward, smoothstep } from "../core/math";
import type { Input } from "../core/input";

/** Meters the camera keeps from walls. */
const WALL_GAP = 0.25;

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
  /** 0 = normal view, 1 = fully aiming. */
  private aimBlend = 0;
  /** Current extra field of view from sprinting. */
  private sprintFov = 0;

  constructor(scene: Scene) {
    this.scene = scene;
    this.camera = new UniversalCamera("chaseCam", new Vector3(0, 3, -6), scene);
    this.camera.minZ = 0.05;
    this.camera.maxZ = 2000;
    this.camera.fov = TUNING.camera.fov;
    this.camera.inputs.clear(); // we drive it ourselves — no built-in controls
  }

  /** Apply mouse movement to the look angles. */
  handleInput(input: Input, frameSeconds: number): void {
    const c = TUNING.camera;
    const { dx, dy } = input.consumeMouseDelta(frameSeconds);
    const sensitivity = c.mouseSensitivity * lerp(1, c.aim.sensitivityMultiplier, this.aimBlend);
    this.yaw += dx * sensitivity;
    this.pitch = clamp(this.pitch + dy * sensitivity, c.minPitch, c.maxPitch);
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

    // 3. Camera collision, in two moves: first sideways to the shoulder, then back.
    //    Going straight from the head to the camera would, near a wall, pull the
    //    view behind the hero's head and block the crosshair. This way the camera
    //    ends up at the shoulder instead, looking past the hero.
    const shoulder = this.sweep(this.pivot, right, shoulderOffset);
    const desiredPos = this.sweep(shoulder, lookDir.scale(-1), distance);

    this.camera.position.copyFrom(desiredPos);
    this.camera.setTarget(desiredPos.add(lookDir));

    // 4. Zoom in while aiming; a touch of extra field of view while sprinting sells the speed.
    this.sprintFov += ((sprinting ? c.sprintFovBoost : 0) - this.sprintFov) * (1 - Math.exp(-6 * dt));
    this.camera.fov = lerp(c.fov + this.sprintFov, c.aim.fov, aim);
  }

  /** Move from a point in a direction (length 1), stopping a little before anything solid. */
  private sweep(from: Vector3, direction: Vector3, length: number): Vector3 {
    const engine = this.scene.getPhysicsEngine() as PhysicsEngine | null; // Havok = physics v2 engine
    if (!engine) return from.add(direction.scale(length));
    // Look slightly past the goal, so the camera also keeps its distance from a wall just behind it.
    engine.raycastToRef(from, from.add(direction.scale(length + WALL_GAP)), this.ray);
    if (!this.ray.hasHit) return from.add(direction.scale(length));
    const toWall = Vector3.Distance(from, this.ray.hitPointWorld);
    return from.add(direction.scale(clamp(toWall - WALL_GAP, 0, length)));
  }
}
