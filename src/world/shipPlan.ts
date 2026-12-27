// SHIP PLAN — where things are inside the ship, in meters from its middle. Numbers only.

/** The upper floor's height, and where the balcony begins. */
export const UPPER = 3.1;
export const EDGE = 0.5;
/** Where the cockpit begins, and the pit in its floor. */
export const BRIDGE = 8.3;
export const PIT = { x: 2.25, z0: 10.02, z1: 12.62, deep: 0.5 };

// The cockpit's walls, windows and desks all follow one curve: half an ellipse, squared off. Same numbers as scripts/ship-interior/geo.py.
const curve = (() => {
  const points: [number, number, number][] = [[-5.15, -0.5, 0]];
  const add = (x: number, z: number) => {
    const [a, b, s] = points[points.length - 1];
    points.push([x, z, s + Math.hypot(x - a, z - b)]);
  };
  for (let i = 0; i <= 400; i++) {
    const t = (i / 400) * Math.PI, c = Math.cos(t);
    add(-5.15 * Math.sign(c) * Math.abs(c) ** 0.78, 5.65 * Math.abs(Math.sin(t)) ** 0.78);
  }
  add(5.15, -0.5);
  return points;
})();
/** Its length in meters. */
export const CURVE = curve[curve.length - 1][2];
/** @param s meters along the curve, from the left @param inward meters toward the middle of the cockpit */
export function onCurve(s: number, inward: number): { x: number; z: number; yaw: number } {
  const i = Math.max(1, curve.findIndex((p) => p[2] >= s)), [a, b] = [curve[i - 1], curve[i]];
  const t = (s - a[2]) / Math.max(1e-6, b[2] - a[2]);
  const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
  const far = Math.hypot(x, z - 2.55);
  return { x: x - (x / far) * inward, z: z - ((z - 2.55) / far) * inward + 8.6, yaw: Math.atan2(x, z - 2.55) };
}
