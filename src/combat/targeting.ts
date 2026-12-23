// TARGETING — plain geometry shared by weapons and enemies. No engine code.

import { clamp } from "../core/math";

export interface Point {
  x: number;
  y: number;
  z: number;
}

/** Compass direction from a to b, in radians (0 = +Z), ignoring height. */
export function yawTo(a: Point, b: Point): number {
  return Math.atan2(b.x - a.x, b.z - a.z);
}

export function flatDistance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.z - a.z);
}

/** Difference between two directions, from 0 to PI. */
export function angleBetween(a: number, b: number): number {
  const d = Math.abs(a - b) % (Math.PI * 2);
  return d > Math.PI ? Math.PI * 2 - d : d;
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** Is a round target inside a sweep in front of someone? */
export function inSweep(from: Point, facing: number, reach: number, arcDegrees: number, target: Point, targetRadius: number): boolean {
  const distance = flatDistance(from, target);
  if (distance > reach + targetRadius) return false;
  // A target isn't a dot. The closer it is, the wider it looks.
  const looksWide = distance <= targetRadius ? Math.PI : Math.asin(targetRadius / distance);
  return angleBetween(facing, yawTo(from, target)) <= toRadians(arcDegrees) / 2 + looksWide;
}

/** Soft-target assist: the best target near the direction you're steering, or null. */
export function pickTarget<T extends { position: Point }>(
  from: Point,
  direction: number,
  candidates: readonly T[],
  assist: { range: number; halfAngle: number },
): T | null {
  let best: T | null = null;
  let bestScore = Infinity;
  for (const c of candidates) {
    const distance = flatDistance(from, c.position);
    const angle = angleBetween(direction, yawTo(from, c.position));
    if (distance > assist.range || angle > toRadians(assist.halfAngle)) continue;
    const score = distance / assist.range + angle / toRadians(assist.halfAngle); // closer and more centered wins
    if (score < bestScore) {
      best = c;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Where does a straight line first touch an upright capsule (a fighter)?
 * @returns how far along the line, 0 to 1, or null for a miss.
 */
export function lineHitsCapsule(a: Point, b: Point, feet: Point, height: number, radius: number): number | null {
  // March in steps smaller than the radius. Simple, and exact enough for bolts.
  const length = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  const steps = Math.max(1, Math.ceil(length / (radius * 0.25)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    const z = a.z + (b.z - a.z) * t;
    const spine = clamp(y, feet.y + radius, feet.y + Math.max(radius, height - radius));
    if (Math.hypot(x - feet.x, y - spine, z - feet.z) <= radius) return t;
  }
  return null;
}
