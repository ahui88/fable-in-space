// REAL MOVES — recorded human movement (Microsoft Rocketbox, MIT): for every bone its turn inside its parent, 15 or 30 times a second.
import url from "../assets/real/moves.bin?url";
import facts from "../assets/real/moves.json";
import { unpack } from "../core/packed";

export interface RealClip {
  name: string;
  frames: number;
  fps: number;
  length: number;
  /** Meters per second over the ground, as recorded. */
  speed: number;
  /** When in the step the left foot is farthest in front, 0..1. */
  lead: number;
  /** frames × 3: where the hips are. */
  hips: Float32Array;
  /** frames × bones × 4 */
  turns: Int16Array;
}
export const MOVE_BONES: string[] = facts.bones;
let loading: Promise<Map<string, RealClip>> | null = null;

export function loadMoves(): Promise<Map<string, RealClip>> {
  return (loading ??= unpack(url).then((packed) => {
    const out = new Map<string, RealClip>();
    let at = 0;
    for (const c of facts.clips) {
      const hips = Float32Array.from(new Int16Array(packed, at, c.frames * 3), (v) => v / 2000);
      at += c.frames * 6 + (c.frames % 2 ? 2 : 0);
      const turns = new Int16Array(packed, at, c.frames * MOVE_BONES.length * 4);
      at += turns.byteLength;
      out.set(c.name, { name: c.name, frames: c.frames, fps: c.fps, length: (c.frames - 1) / c.fps, speed: c.speed, lead: c.lead, hips, turns });
    }
    return out;
  }));
}

/** Everybody's pose at one moment: bones × 4 turns, and the hips. */
export interface Pose {
  turns: Float32Array;
  hips: [number, number, number];
}
export const newPose = (): Pose => ({ turns: new Float32Array(MOVE_BONES.length * 4), hips: [0, 0, 0] });

export function readClip(c: RealClip, seconds: number, out: Pose): void {
  const f = (((seconds % c.length) + c.length) % c.length) * c.fps;
  const i = Math.min(c.frames - 2, Math.floor(f));
  const t = f - i;
  const n = MOVE_BONES.length * 4;
  for (let k = 0; k < n; k++) out.turns[k] = (c.turns[i * n + k] * (1 - t) + c.turns[(i + 1) * n + k] * t) / 32767; // close enough together to go straight
  for (let k = 0; k < 3; k++) out.hips[k] = c.hips[i * 3 + k] * (1 - t) + c.hips[(i + 1) * 3 + k] * t;
}

/** Moves `a` toward `b`. Turns are made whole again. */
export function mixPose(a: Pose, b: Pose, share: number): void {
  const [x, y] = [a.turns, b.turns];
  for (let k = 0; k < x.length; k += 4) {
    const s = x[k] * y[k] + x[k + 1] * y[k + 1] + x[k + 2] * y[k + 2] + x[k + 3] * y[k + 3] < 0 ? -share : share;
    let long = 0;
    for (let j = k; j < k + 4; j++) {
      x[j] = x[j] * (1 - share) + y[j] * s;
      long += x[j] * x[j];
    }
    long = 1 / Math.sqrt(long || 1);
    for (let j = k; j < k + 4; j++) x[j] *= long;
  }
  for (let k = 0; k < 3; k++) a.hips[k] += (b.hips[k] - a.hips[k]) * share;
}
export function copyPose(from: Pose, to: Pose): void {
  to.turns.set(from.turns);
  for (let k = 0; k < 3; k++) to.hips[k] = from.hips[k];
}
