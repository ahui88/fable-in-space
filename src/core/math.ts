// Small math helpers shared by gameplay and camera code.

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** Blend between two numbers: t = 0 gives a, t = 1 gives b, 0.5 the midpoint. */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Move a value toward a target by at most maxStep, without overshooting. */
export function moveToward(value: number, target: number, maxStep: number): number {
  return value < target ? Math.min(target, value + maxStep) : Math.max(target, value - maxStep);
}

/** Reshape a steady 0..1 progress into one that starts and ends gently ("ease in, ease out"). */
export function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/** Interpolate between two angles the short way around the circle. */
export function lerpAngle(a: number, b: number, t: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
