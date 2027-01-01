// ─────────────────────────────────────────────────────────────────────────────
// ENEMY POSE — how a robot holds its body, for whatever its brain is doing.
//
// Robots don't need recorded animations. A pose is a handful of angles, and the view
// glides from one pose to the next. What matters most is the warning: every windup has
// a shape of its own, so you learn to read them.
//
// Angles in radians. Positive: `lean` forward, `raise` an arm forward and up (1.57 =
// straight ahead, 3.1 = overhead), `out` an arm sideways, `elbow` bent, `twist` to its left.
// ─────────────────────────────────────────────────────────────────────────────

import type { AttackData, EnemyKind } from "../config/combatData";
import type { BrainState } from "./brain";

/** Lying on his back, spinning as a disc, up in the air, tongue out, or nodding off. */
export type Act = "onBack" | "spin" | "fly" | "tongue" | "swallow" | "asleep";

export interface EnemyMood {
  state: BrainState;
  attack: AttackData | null;
  /** Seconds in this state. */
  seconds: number;
  /** 0..1 through the warning. */
  windup: number;
  raging: boolean;
  health: number;
  /** m/s */
  speed: number;
  /** Off the ground against its will: tumbles around its middle. */
  tumbles: boolean;
  act?: Act | null;
}

interface Arm {
  raise: number;
  out: number;
  elbow: number;
}

export interface Pose {
  lean: number;
  twist: number;
  /** Body lowered, in meters. */
  crouch: number;
  nod: number;
  left: Arm;
  right: Arm;
  /** 1 = legs walk, 0 = legs planted. */
  walk: number;
  /** How quickly to glide there. High = snappy. */
  snap: number;
}

const arm = (raise: number, elbow = 0.3, out = 0.12): Arm => ({ raise, elbow, out });
const base = (over: Partial<Pose>): Pose => ({ lean: 0, twist: 0, crouch: 0, nod: 0, left: arm(0), right: arm(0), walk: 1, snap: 14, ...over });

function acting(act: Act, time: number): Pose {
  const s = Math.sin(time * 9);
  if (act === "onBack") return base({ nod: 0.4 + s * 0.15, left: arm(1.3 + s * 0.5, 0.5, 0.7), right: arm(1.3 - s * 0.5, 0.5, 0.7), snap: 12 });
  if (act === "spin") return base({ left: arm(0.1, 0), right: arm(0.1, 0), walk: 0, snap: 20 });
  if (act === "fly") return base({ lean: 0.35, nod: -0.3, left: arm(0.5, 0.5, 0.5), right: arm(0.5, 0.5, 0.5), walk: 0, snap: 8 });
  if (act === "tongue") return base({ lean: 0.5 + s * 0.05, crouch: 0.3, nod: -0.35, left: arm(-0.6, 0.3, 0.5), right: arm(-0.6, 0.3, 0.5), walk: 0, snap: 24 });
  if (act === "swallow") return base({ lean: -0.3, nod: -0.5, left: arm(0.9, 1.4), right: arm(0.9, 1.4), walk: 0, snap: 14 });
  return base({ lean: 0.5, crouch: 0.25, nod: 0.5 + Math.sin(time * 1.6) * 0.08, left: arm(0.35, 0.1), right: arm(0.35, 0.1), walk: 0, snap: 5 });
}

export function enemyPose(kind: EnemyKind, m: EnemyMood, time: number): Pose {
  if (m.act) return acting(m.act, time);
  if (m.state === "stagger") return staggered(kind, m, time);
  if (kind === "boss" || kind === "chair") return boss(m, time);
  if (kind === "shield") return shield(m);
  if (kind === "rusher") return rusher(m);
  // The drone leans into its flight, and rears back to shoot.
  return base({ lean: m.state === "windup" ? -0.35 * m.windup : m.state === "attack" ? 0.3 : Math.min(0.3, m.speed * 0.07) });
}

function staggered(kind: EnemyKind, m: EnemyMood, time: number): Pose {
  const shake = Math.sin(time * 32) * 0.1 * Math.max(0, 1 - m.seconds);
  if (kind === "boss" || kind === "chair") return base({ lean: 0.55, crouch: 0.35, nod: 0.35 + shake, left: arm(0.5, 0.2, 0.3), right: arm(0.35, 0.2, 0.35), walk: 0 });
  return base({ lean: -0.35 + shake, nod: -0.3, left: arm(-0.2, 0.3, 0.9), right: arm(-0.2, 0.3, 0.9), walk: 0, snap: 22 });
}

function rusher(m: EnemyMood): Pose {
  if (m.state === "windup") {
    const w = m.windup;
    return base({ lean: -0.4 * w, crouch: 0.16 * w, nod: 0.35 * w, left: arm(-0.9 * w, 1.6 * w), right: arm(-0.9 * w, 1.6 * w), walk: 0 });
  }
  if (m.state === "attack") return base({ lean: 0.65, nod: -0.5, left: arm(1.9, 0), right: arm(1.9, 0), walk: 0, snap: 40 });
  if (m.state === "recover") return base({ lean: 0.5, crouch: 0.1, nod: 0.2, left: arm(0.4, 0.1), right: arm(0.4, 0.1), walk: 0, snap: 10 });
  return base({ lean: Math.min(0.32, m.speed * 0.055), nod: -Math.min(0.25, m.speed * 0.04), left: arm(0.1, 1), right: arm(0.1, 1) });
}

function shield(m: EnemyMood): Pose {
  // The shield hangs on the left arm. Raised it covers him; everywhere else he's open.
  const guard = { left: arm(1.05, 0.55, -0.15), right: arm(0.3, 0.9) };
  if (m.state === "windup") {
    const w = m.windup;
    return base({ lean: -0.18 * w, twist: 0.45 * w, crouch: 0.12 * w, left: arm(1.05 - 0.55 * w, 0.55 + 0.9 * w, -0.15), right: arm(0.3, 0.9), walk: 0 });
  }
  if (m.state === "attack") return base({ lean: 0.4, twist: -0.5, left: arm(1.75, 0, -0.1), right: arm(-0.5, 0.6), walk: 0, snap: 40 });
  if (m.state === "recover") return base({ lean: 0.42, twist: -0.3, crouch: 0.08, nod: 0.3, left: arm(0.15, 0.1, 0.5), right: arm(0.2, 0.2), walk: 0, snap: 9 });
  if (m.state === "idle") return base(guard);
  return base({ ...guard, crouch: 0.06, lean: 0.1 });
}

function boss(m: EnemyMood, time: number): Pose {
  if (m.state === "rage") {
    const roar = Math.sin(time * 40) * 0.05;
    return base({ lean: -0.3 + roar, nod: -0.45 + roar, left: arm(0.8, 0.9, 1.3), right: arm(0.8, 0.9, 1.3), walk: 0, snap: 9 });
  }
  const w = m.windup;
  const name = m.attack?.name;
  if (m.state === "windup") {
    // Sweep: the right arm goes far out. Slam: both fists overhead. Volley: chest out, cannons level. Charge: down like a bull.
    if (name === "sweep") return base({ twist: -0.75 * w, lean: 0.05, crouch: 0.1 * w, left: arm(0.5, 0.7), right: arm(1.2 * w, 0.2, 1.15 * w), walk: 0 });
    if (name === "slam") return base({ lean: -0.25 * w, nod: -0.25 * w, left: arm(2.9 * w, 0.35, 0.2), right: arm(2.9 * w, 0.35, 0.2), walk: 0 });
    if (name === "tongue") return base({ lean: -0.3 * w, nod: -0.3 * w, crouch: 0.2 * w, left: arm(-0.5 * w, 0.4, 0.3), right: arm(-0.5 * w, 0.4, 0.3), walk: 0 });
    if (name === "bite") return base({ lean: -0.15 * w, nod: -0.3 * w, crouch: 0.25 * w, left: arm(1.4 * w, 1.2, 0.5), right: arm(1.4 * w, 1.2, 0.5), walk: 0 });
    if (name === "volley") return base({ lean: 0.12, crouch: 0.15 * w, nod: -0.1, left: arm(-0.3, 1.3, 0.5), right: arm(-0.3, 1.3, 0.5), walk: 0 });
    return base({ lean: 0.6 * w, crouch: 0.3 * w, nod: -0.55 * w + Math.sin(time * 38) * 0.04 * w, left: arm(-0.7 * w, 0.9), right: arm(-0.7 * w, 0.9), walk: 0 });
  }
  if (m.state === "attack") {
    if (name === "sweep") return base({ twist: 1, lean: 0.25, left: arm(-0.4, 0.5), right: arm(1.5, 0, 0.1), walk: 0, snap: 22 });
    if (name === "slam") return base({ lean: 0.75, crouch: 0.35, left: arm(1.35, 0), right: arm(1.35, 0), walk: 0, snap: 45 });
    if (name === "volley") return base({ lean: -0.2, left: arm(-0.3, 1.3, 0.5), right: arm(-0.3, 1.3, 0.5), walk: 0, snap: 40 });
    return base({ lean: 0.7, nod: -0.6, left: arm(0.7, 0.9), right: arm(0.7, 0.9), snap: 20 });
  }
  if (m.state === "recover") {
    if (name === "slam") return base({ lean: 0.7, crouch: 0.35, nod: 0.1, left: arm(1.2, 0), right: arm(1.2, 0), walk: 0, snap: 8 });
    if (name === "sweep") return base({ twist: 0.8, lean: 0.25, left: arm(0, 0.4), right: arm(1, 0.2), walk: 0, snap: 6 });
    return base({ lean: 0.15, walk: 0, snap: 6 });
  }
  return base({ lean: m.raging ? 0.2 : 0.06, nod: m.raging ? -0.12 : 0, left: arm(0.15, 0.55, 0.22), right: arm(0.15, 0.55, 0.22) });
}
