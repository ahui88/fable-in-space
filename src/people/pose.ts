// POSE — adds a performer's posture to the bones, on top of whatever recorded animation plays.

import { Quaternion, Vector3 } from "../core/babylon";
import type { Angles } from "./gaze";
import type { Posture } from "./performer";

/** From the hips up. A bone turns everything after it. */
export const SPINE = ["pelvis", "spine_01", "spine_02", "spine_03", "neck_01", "Head"] as const;
const SHOULDERS = ["clavicle_l", "clavicle_r"] as const;
const RAD = Math.PI / 180;

interface Bent {
  name: string;
  turn: Quaternion;
}

/** The recorded turn of each bone in, the bent one out. One per body: it keeps the scraps it works with. */
export class PoseLayer {
  /** Which way the face points, from the body: known after `bend`. */
  readonly faces: Angles = { side: 0, up: 0 };
  private spine: number[];
  private shoulders: number[];
  private ahead: Vector3;
  private above = new Quaternion();
  private back = new Quaternion();
  private extra = new Quaternion();
  private dir = new Vector3();

  /** @param rest the bones in the pose the body was made in, looking straight ahead */
  constructor(rest: readonly Bent[]) {
    const at = (name: string) => rest.findIndex((b) => b.name === name);
    this.spine = SPINE.map(at);
    this.shoulders = SHOULDERS.map(at);
    // What "ahead" is, as the head bone sees it.
    const all = this.spine.reduce((q, i) => q.multiply(rest[i].turn), new Quaternion());
    this.ahead = new Vector3(0, 0, 1).applyRotationQuaternion(Quaternion.Inverse(all));
  }

  /** @param share 0..1: how much of the posture. In a fight there's none of it, but the face still points somewhere. */
  bend(turns: readonly Quaternion[], p: Posture, share = 1): void {
    const s = share * RAD;
    const { above, extra } = this;
    above.copyFromFloats(0, 0, 0, 1);
    this.spine.forEach((i, n) => {
      if (n > 0 && s > 0) {
        if (n <= 3) this.turn(p.chestSide * s * [0, 0.25, 0.3, 0.45][n], p.chestLean * s * [0, 0.3, 0.3, 0.4][n], p.chestTilt * s * [0, 0.45, 0.35, 0.2][n]);
        else this.turn(p.headSide * s * [0.42, 0.58][n - 4], p.headNod * s * [0.38, 0.62][n - 4], p.headTilt * s * [0.4, 0.6][n - 4]);
        this.apply(turns[i], extra);
      }
      above.multiplyToRef(turns[i], above);
      if (n !== 3 || s === 0) return;
      this.shoulders.forEach((k, right) => {
        if (k < 0) return;
        this.turn(0, 0, right ? p.shoulderR * s : -p.shoulderL * s);
        this.apply(turns[k], extra);
      });
    });
    this.ahead.rotateByQuaternionToRef(above, this.dir);
    this.faces.side = Math.atan2(this.dir.x, this.dir.z) / RAD;
    this.faces.up = Math.asin(Math.max(-1, Math.min(1, this.dir.y))) / RAD;
  }

  /** The body's own directions: +x is its left, y up, z ahead. Tilt to the left is the ear to the left shoulder. */
  private turn(side: number, down: number, tilt: number): void {
    Quaternion.RotationYawPitchRollToRef(side, down, -tilt, this.extra);
  }

  /** Turns a bone as seen from the body, not from its parent bone. */
  private apply(turn: Quaternion, by: Quaternion): void {
    const { above, back } = this;
    Quaternion.InverseToRef(above, back);
    const q = back.multiply(by).multiply(above).multiply(turn);
    turn.copyFrom(q);
  }
}
