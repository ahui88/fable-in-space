// A few sums with points and directions in space, as plain objects: the fight needs no graphics to run.

export interface V {
  x: number;
  y: number;
  z: number;
}
export const v = (x: number, y: number, z: number): V => ({ x, y, z });
export const add = (a: V, b: V, k = 1): V => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
export const sub = (a: V, b: V): V => add(a, b, -1);
export const scale = (a: V, k: number): V => ({ x: a.x * k, y: a.y * k, z: a.z * k });
export const dot = (a: V, b: V): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const size = (a: V): number => Math.hypot(a.x, a.y, a.z);
export const far = (a: V, b: V): number => size(sub(a, b));
export const unit = (a: V): V => {
  const s = size(a);
  return s > 1e-9 ? scale(a, 1 / s) : v(0, 0, 1);
};
export const cross = (a: V, b: V): V => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
/** Which way a yaw and pitch look. Positive pitch is down, as for the camera. */
export const heading = (yaw: number, pitch: number): V => ({ x: Math.sin(yaw) * Math.cos(pitch), y: -Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) });
/** To the right of a direction, level with the horizon. */
export const rightOf = (d: V): V => unit(cross(v(0, 1, 0), d));

/** Turns one direction toward another by at most this angle. */
export function turnToward(from: V, to: V, most: number): V {
  const c = Math.min(1, Math.max(-1, dot(from, to)));
  const angle = Math.acos(c);
  if (angle <= most) return to;
  let side = sub(to, scale(from, c));
  if (size(side) < 1e-6) side = rightOf(from); // exactly behind: any way round will do
  return unit(add(scale(from, Math.cos(most)), unit(side), Math.sin(most)));
}

/** Where to aim so that a shot meets a moving target. */
export function lead(from: V, target: V, velocity: V, speed: number): V {
  let t = far(from, target) / speed;
  for (let i = 0; i < 3; i++) t = far(from, add(target, velocity, t)) / speed;
  return add(target, velocity, t);
}

/** Does something moving from a to b pass within r of a point? */
export function passes(a: V, b: V, point: V, r: number): boolean {
  const d = sub(b, a);
  const t = Math.min(1, Math.max(0, dot(sub(point, a), d) / (dot(d, d) || 1)));
  return far(add(a, d, t), point) <= r;
}
