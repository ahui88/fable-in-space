// STICK — the maths of an on-screen thumbstick. No browser code, so it's easy to test.

export interface StickOptions {
  /** Pixels from the middle at which the hero walks at full speed. */
  radius: number;
  /** Ignore this much of the radius (0..1): a resting thumb is never perfectly still. */
  deadZone: number;
  /** Push this many radii out, mostly forward, to sprint. */
  sprintAt: number;
}

export interface StickState {
  /** -1..1, right and forward positive. Length at most 1. */
  x: number;
  y: number;
  sprint: boolean;
}

/** @param dx,dy the thumb's distance from the middle in pixels; screen y points down */
export function readStick(dx: number, dy: number, o: StickOptions): StickState {
  const length = Math.hypot(dx, dy) / o.radius;
  if (length <= o.deadZone) return { x: 0, y: 0, sprint: false };
  const push = Math.min(1, (length - o.deadZone) / (1 - o.deadZone));
  const x = (dx / o.radius / length) * push;
  const y = (-dy / o.radius / length) * push;
  return { x, y, sprint: length >= o.sprintAt && y > 0.7 };
}
