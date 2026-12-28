// ─────────────────────────────────────────────────────────────────────────────
// WHIRL — the math of the Gravity Well: where it may be placed, and how whoever
// is caught circles it. No engine objects but vectors, so it's easy to test.
// ─────────────────────────────────────────────────────────────────────────────

import { GRAVITY_WELL } from "../config/combatData";
import { Vector3 } from "../core/babylon";

/** The nearest spot to where you point that's still in range. Height doesn't count. */
export function withinReach(feet: Vector3, point: Vector3, range = GRAVITY_WELL.castRange): { spot: Vector3; isLimited: boolean } {
  const [x, z] = [point.x - feet.x, point.z - feet.z];
  const far = Math.hypot(x, z);
  if (far <= range) return { spot: point.clone(), isLimited: false };
  return { spot: new Vector3(feet.x + (x / far) * range, point.y, feet.z + (z / far) * range), isLimited: true };
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Everybody moves on around the circle, and those who are too close together drift apart. */
export function turnSlots(angles: number[], dt: number): number[] {
  const gap = Math.min(1.2, (Math.PI * 2) / Math.max(1, angles.length));
  return angles.map((a, i) => {
    let push = 0;
    angles.forEach((b, j) => {
      if (i === j) return;
      const apart = wrap(a - b) || (i > j ? 1e-3 : -1e-3);
      if (Math.abs(apart) < gap) push += Math.sign(apart) * (1 - Math.abs(apart) / gap);
    });
    return a + (GRAVITY_WELL.orbit.spin + push * 5) * dt;
  });
}

/** How to move to get to your place on the circle. @param ground middle of the well, on the floor */
export function whirlVelocity(ground: Vector3, center: Vector3, halfHeight: number, angle: number, seconds: number): Vector3 {
  const { radius, height, bob } = GRAVITY_WELL.orbit;
  const place = new Vector3(
    ground.x + Math.sin(angle) * radius,
    ground.y + height + halfHeight + Math.sin(seconds * 4 + angle) * bob,
    ground.z + Math.cos(angle) * radius,
  );
  const way = place.subtractInPlace(center);
  const far = way.length();
  if (far < 0.01) return Vector3.Zero();
  return way.scaleInPlace(Math.min(GRAVITY_WELL.pullSpeed, far / 0.12) / far); // slower near the end, so nobody shakes
}
