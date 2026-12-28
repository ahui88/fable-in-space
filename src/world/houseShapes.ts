// ─────────────────────────────────────────────────────────────────────────────
// HOUSE SHAPES — the buildings you can walk into, as plain boxes. You bump into `solids`; the sun is
// blocked by `blockers` (a few boxes do that for a fraction of the price of every bottle).
// x out of the front door, height, z up the street, from the middle of the front wall. The same
// numbers as in scripts/buildings/<name>.py.
// ─────────────────────────────────────────────────────────────────────────────

import { CLINIC, STORE, STRAW, type OpenHouse } from "../config/townData";

export type Three = [number, number, number];
export interface Solids {
  box(size: Three, at: Three, turn?: Three): void;
  /** Standing on the floor. */
  round(radius: number, height: number, x: number, z: number): void;
  /** The bed you wake up on. Isn't there while you sit on its edge. */
  bed(size: Three, at: Three): void;
}
export type Blocker = (size: Three, at: Three, turn?: number) => void;
export interface HouseShape { solids: (s: Solids) => void; blockers: (box: Blocker) => void }

type Hole = [number, number, number, number];
/** A wall with holes, cut into boxes. Holes: from, to, bottom, top. */
function wall(x0: number, x1: number, top: number, holes: Hole[], put: (a: number, b: number, c: number, d: number) => void): void {
  const xs = [...new Set([x0, x1, ...holes.flatMap((h) => [h[0], h[1]])])].sort((a, b) => a - b);
  const ys = [...new Set([-0.4, top, ...holes.flatMap((h) => [h[2], h[3]])])].sort((a, b) => a - b);
  const isOpen = (i: number, j: number) => holes.some((h) => h[0] <= xs[i] + 1e-6 && h[1] >= xs[i + 1] - 1e-6 && h[2] <= ys[j] + 1e-6 && h[3] >= ys[j + 1] - 1e-6);
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) if (!isOpen(i, j)) put(xs[i], xs[i + 1], ys[j], ys[j + 1]);
}
const T = 0.16; // how thick walls are

/** Floor, porch, the way up, and walls with a door in the front one. */
function shell(H: OpenHouse, { box }: Solids, front: number, side: number, doorTop: number): void {
  const { halfWidth: W, depth: D, floor: F, porch, door } = H;
  box([D + porch, 0.6, 2 * W], [(porch - D) / 2, F - 0.3, 0]);
  box([0.9, 0.3, 2 * W], [porch + 0.36, F - 0.31, 0], [0, 0, -0.27]); // up onto the porch without a jump
  for (const s of [-1, 1]) {
    box([0.24, front, W - door.half], [-0.08, front / 2, s * (door.half + (W - door.half) / 2)]);
    box([D, side, 0.24], [-D / 2, side / 2, s * (W - 0.08)]);
  }
  box([0.24, front - doorTop, 2 * door.half], [-0.08, (front + doorTop) / 2, 0]);
  box([0.24, side, 2 * W], [-D + 0.08, side / 2, 0]);
}

const saloon: HouseShape = {
  solids: (put) => {
    const { box, round } = put;
    const { halfWidth: W, depth: D, floor: F } = STRAW;
    shell(STRAW, put, 6.4, 4.4, 2.62);
    box([D + 0.4, 0.2, 2 * W], [-D / 2, 4.32, 0], [0, 0, 0.085]); // the roof
    box([2.5, 0.12, 2 * W + 0.2], [1.2, 3.25, 0], [0, 0, -0.207]);
    // The bar, and the cupboards behind it
    box([0.68, 1.1, 6.2], [-6.75, F + 0.55, -0.8]);
    box([0.52, 1.0, 5.7], [-8.76, F + 0.5, -0.85]);
    for (const z of [-2.6, 0.95]) box([0.26, 1.9, 2.2], [-8.88, 2.1, z]);
    for (const [x, z] of [[-2.55, 3.2], [-2.35, -3.05], [-5.05, 3.75]]) round(0.5, 0.8, x, z);
    for (const z of [-3.35, -2.55, 0.75, 1.55]) round(0.17, 0.8, -5.92, z);
    round(0.32, 1.1, -7.95, 4.35);
    round(0.36, 0.9, -8.35, 2.9);
    round(0.36, 1.2, -0.75, -4.55);
    box([0.85, 0.5, 0.45], [-1.45, F + 0.25, -4.72]);
    // The porch
    for (const z of [-W + 0.12, -1.75, 1.75, W - 0.12]) box([0.18, 3, 0.18], [1.9, 1.6, z]);
    for (const s of [-1, 1]) box([0.12, 1.0, 3.4], [1.9, F + 0.5, s * 3.46]);
    for (const [x, z] of [[0.55, 1.6], [1.35, -4.75]]) round(0.37, 0.9, x, z);
    round(0.37, 0.8, 2.75, -4.6);
    box([0.5, 0.9, 1.16], [0.42, F + 0.45, -3.2]);
    round(0.4, 1.0, 0.95, 3.75);
    box([0.5, 1.1, 0.5], [-1.2, 0.55, W + 0.3]);
    round(0.35, 0.9, -7.9, -W - 0.5);
  },
  blockers: (box) => {
    const { halfWidth: W, depth: D, floor: F } = STRAW;
    wall(-W, W, 4.5, [[-0.85, 0.85, F - 0.6, 2.62], [-4.35, -1.95, 1.05, 2.75], [1.95, 4.35, 1.05, 2.75]], (a, b, c, d) => box([T, d - c, b - a], [-0.1, (c + d) / 2, (a + b) / 2]));
    for (const s of [-1, 1]) wall(-D, 0, 3.9, [[-6.4, -5, 1.2, 2.6]], (a, b, c, d) => box([b - a, d - c, T], [(a + b) / 2, (c + d) / 2, s * (W - 0.09)]));
    box([T, 4.3, 2 * W], [-D + 0.1, 1.75, 0]);
    box([0.08, 2.3, 2 * W + 0.4], [0.06, 5.35, 0]);
    // The roof, around the skylight
    const slope = 0.085;
    const lid = (x0: number, x1: number, z0: number, z1: number) => box([x1 - x0 + 0.02, 0.1, z1 - z0], [(x0 + x1) / 2, 4.63 + (slope * (x0 + x1)) / 2, (z0 + z1) / 2], slope);
    lid(-D - 0.3, -3.7, -W - 0.25, W + 0.25);
    lid(-2.3, 0, -W - 0.25, W + 0.25);
    lid(-3.7, -2.3, -W - 0.25, -0.75);
    lid(-3.7, -2.3, 0.75, W + 0.25);
    box([0.05, 0.05, 1.5], [-3, 4.6, 0]);
    // Window bars
    for (const c of [-3.15, 3.15]) {
      for (let i = 1; i < 4; i++) box([0.05, 1.7, 0.035], [-0.06, 1.9, c - 1.2 + i * 0.6]);
      for (const y of [1.62, 2.18]) box([0.05, 0.035, 2.4], [-0.06, y, c]);
    }
    for (const s of [-1, 1]) {
      box([0.035, 1.4, 0.05], [-5.7, 1.9, s * (W - 0.06)]);
      box([1.4, 0.035, 0.05], [-5.7, 1.9, s * (W - 0.06)]);
    }
    // The porch
    box([2.42, 0.06, 2 * W + 0.3], [1.22, 3.24, 0], -0.207);
    for (const z of [-W + 0.12, -1.75, 1.75, W - 0.12]) box([0.13, 3, 0.13], [1.9, 1.5, z]);
    for (const s of [-1, 1]) {
      box([0.1, 0.05, 3.45], [1.9, F + 0.95, s * 3.46]);
      for (let i = 0; i < 21; i++) box([0.035, 0.75, 0.035], [1.9, F + 0.57, s * (1.9 + i * 0.16)]);
    }
    for (const [x, z] of [[0.55, 1.6], [1.35, -4.75], [2.75, -4.6]]) box([0.6, 0.9, 0.6], [x, F + 0.4, z]);
    // Furniture the sun can reach
    for (const [x, z] of [[-2.55, 3.2], [-2.35, -3.05], [-5.05, 3.75]]) {
      box([0.95, 0.04, 0.95], [x, F + 0.75, z]);
      box([0.12, 0.75, 0.12], [x, F + 0.38, z]);
    }
    box([0.68, 1.1, 6.2], [-6.75, F + 0.53, -0.8]);
  },
};

const clinic: HouseShape = {
  solids: (put) => {
    const { box, round, bed } = put;
    const { halfWidth: W, depth: D, floor: F } = CLINIC;
    shell(CLINIC, put, 5.2, 4.2, 2.5);
    box([1.16, 0.3, 2.1], [2.35, -0.07, 0], [0, 0, -0.138]); // the ramp
    box([D, 0.4, 2 * W], [-D / 2, 3.45, 0]); // the ceiling
    box([D + 0.4, 0.2, 2 * W], [-D / 2, 4.0, 0], [0, 0, 0.085]);
    box([2.1, 0.12, 2 * W + 0.2], [1.05, 3.0, 0], [0, 0, -0.188]);
    // Beds, and what stands around them
    bed([0.92, 0.5, 2.05], [-2.05, F + 0.25, 3.18]);
    box([0.92, 0.5, 2.05], [-5.35, F + 0.25, 3.18]);
    box([0.1, 2.2, 1.75], [-3.72, 1.4, 3.42]);
    round(0.1, 2, -2.8, 3.85);
    round(0.33, 1.3, -0.72, 3.6);
    // The operating corner, and the desk
    round(0.42, 1.15, -6.7, 0.55);
    box([0.5, 0.8, 0.85], [-7.6, F + 0.4, 1.75]);
    box([0.65, 1.25, 1.05], [-7.92, F + 0.62, 3.35]);
    box([0.8, 0.75, 1.65], [-6.75, F + 0.37, -2.75]);
    round(0.2, 0.6, -7.65, -2.7);
    // Waiting
    for (const x of [-1.35, -2.1, -2.85]) box([0.55, 0.8, 0.5], [x, F + 0.4, -3.98]);
    round(0.2, 0.6, -4.35, -3.9);
    round(0.1, 1.2, -0.42, -3.9);
    round(0.12, 0.6, -0.42, -2);
    round(0.2, 0.6, -3.3, -1.6);
    // The porch
    for (const z of [-W + 0.12, -1.5, 1.5, W - 0.12]) box([0.16, 3, 0.16], [1.7, 1.5, z]);
    for (const s of [-1, 1]) {
      box([0.12, 1, 2.76], [1.7, F + 0.5, s * 2.94]);
      box([1, 1, 0.08], [2.27, 0.5, s * 1.16]);
    }
    round(0.4, 0.95, 0.95, 3.1);
    round(0.16, 0.35, 0.45, -2.1);
    box([0.5, 1.2, 0.6], [2.4, 0.6, -3.1]);
    round(0.35, 0.9, -7, -W - 0.5);
  },
  blockers: (box) => {
    const { halfWidth: W, depth: D, floor: F } = CLINIC;
    const windows: Hole[] = [[-3.85, -2.15, 1, 2.55], [2.15, 3.85, 1, 2.55]];
    // The doors let light through their glass, open or not
    wall(-W, W, 4.2, [[-0.86, -0.05, F + 1.08, 2.4], [0.05, 0.86, F + 1.08, 2.4], ...windows], (a, b, c, d) => box([T, d - c, b - a], [-0.1, (c + d) / 2, (a + b) / 2]));
    wall(-D, 0, 3.7, [[-6, -4.6, 1.25, 2.5]], (a, b, c, d) => box([b - a, d - c, T], [(a + b) / 2, (c + d) / 2, -(W - 0.09)]));
    wall(-D, 0, 3.7, [[-4.25, -3.15, 1.65, 2.6]], (a, b, c, d) => box([b - a, d - c, T], [(a + b) / 2, (c + d) / 2, W - 0.09]));
    box([T, 4, 2 * W], [-D + 0.1, 1.6, 0]);
    box([0.08, 1.4, 2 * W + 0.3], [0.08, 4.72, 0]);
    box([D + 0.3, 0.1, 2 * W + 0.5], [-D / 2 - 0.15, 4.36 - (0.085 * D) / 2, 0], 0.085);
    // Window bars
    for (const c of [-3, 3]) {
      for (let i = 1; i < 3; i++) box([0.05, 1.55, 0.035], [-0.06, 1.77, c - 0.85 + i * 0.57]);
      for (const y of [1.52, 2.03]) box([0.05, 0.035, 1.7], [-0.06, y, c]);
    }
    box([0.035, 1.25, 0.05], [-5.3, 1.87, -(W - 0.06)]);
    box([1.4, 0.035, 0.05], [-5.3, 1.87, -(W - 0.06)]);
    box([0.035, 0.95, 0.05], [-3.7, 2.12, W - 0.06]);
    // The porch
    box([2.12, 0.06, 2 * W + 0.3], [1.1, 3.0, 0], -0.188);
    for (const z of [-W + 0.12, -1.5, 1.5, W - 0.12]) box([0.12, 2.8, 0.12], [1.7, 1.4, z]);
    for (const s of [-1, 1]) for (const [y, h] of [[0.92, 0.05], [0.6, 0.05], [0.3, 0.05]]) box([0.07, h, 2.76], [1.7, F + y, s * 2.94]);
    box([0.03, 0.36, 1.36], [1.76, F + 0.62, -3]);
    box([0.5, 0.5, 0.5], [0.95, F + 0.3, 3.1]);
    // Furniture the sun can reach
    for (const x of [-2.05, -5.35]) box([0.86, 0.12, 1.9], [x, F + 0.38, 3.18]);
    box([0.04, 1.85, 1.7], [-3.72, F + 1.2, 3.37]);
    box([0.75, 0.7, 1.55], [-6.75, F + 0.36, -2.75]);
    for (const x of [-1.35, -2.1, -2.85]) box([0.45, 0.04, 0.4], [x, F + 0.42, -3.9]);
  },
};

const store: HouseShape = {
  solids: (put) => {
    const { box, round } = put;
    const { halfWidth: W, depth: D, floor: F } = STORE;
    shell(STORE, put, 5.6, 4.4, 2.55);
    box([D, 0.4, 2 * W], [-D / 2, 3.71, 0]); // the ceiling
    box([D + 0.4, 0.2, 2 * W], [-D / 2, 4.25, 0], [0, 0, 0.075]);
    box([2.05, 0.1, 2 * W], [1.05, 3.05, 0], [0, 0, -0.353]); // the awning
    // The counter, and the shelves behind it
    box([0.7, 1.05, 4.97], [-6.15, F + 0.52, -1.075]);
    box([0.42, 2.65, 6.3], [-8.43, F + 1.32, -1.4]);
    box([0.34, 0.1, 1.64], [-8.48, 1.07, 3.05]);
    // The middle
    box([2.82, 2.1, 0.62], [-2.93, F + 1.05, -2.35]);
    box([0.5, 0.5, 0.75], [-4.85, F + 0.25, -2.35]);
    box([1.95, 1.1, 0.92], [-3, F + 0.55, 2.45]);
    round(0.12, 0.6, -3.95, 3.2);
    round(0.12, 0.6, -3.65, 3.4);
    // Along the walls
    box([0.66, 1, 2.72], [-0.55, F + 0.5, -2.95]);
    round(0.46, 1.8, -0.95, 3.1);
    box([1.4, 2.1, 0.62], [-6.1, F + 1.05, 4.41]);
    box([1.26, 2.4, 1.2], [-4.25, F + 1.2, 4.14]);
    box([0.95, 1.3, 0.5], [-7.3, F + 0.65, -4.4]);
    round(0.36, 1.2, -1, -4.3);
    round(0.25, 0.35, -0.72, 1.38);
    round(0.2, 0.6, -5.3, 2.9);
    // The boardwalk, and beside the house
    box([0.68, 1.2, 1.85], [0.62, F + 0.6, 3]);
    round(0.36, 1.1, 0.6, -3);
    for (const [x, z] of [[0.45, -4.35], [0.45, -3.92], [0.85, -4.2]]) round(0.19, 0.55, x, z);
    round(0.15, 0.6, 1.35, 4.4);
    round(0.42, 1.3, 2.3, -1.8);
    round(0.5, 0.5, -1.4, -W - 0.45);
    round(0.55, 0.45, -2.65, -W - 0.42);
    round(0.35, 0.9, -4.2, -W - 0.5);
  },
  blockers: (box) => {
    const { halfWidth: W, depth: D, floor: F } = STORE;
    const windows: Hole[] = [[-4.35, -1.6, 0.75, 2.7], [1.6, 4.35, 0.75, 2.7]];
    wall(-W, W, 4.4, [[-0.84, -0.1, F + 1.04, 2.38], [0.1, 0.84, F + 1.04, 2.38], ...windows], (a, b, c, d) => box([T, d - c, b - a], [-0.1, (c + d) / 2, (a + b) / 2]));
    wall(-D, 0, 3.95, [[-7.8, -6.7, 1.75, 2.75]], (a, b, c, d) => box([b - a, d - c, T], [(a + b) / 2, (c + d) / 2, -(W - 0.09)]));
    wall(-D, 0, 3.95, [[-6.9, -5.5, 2, 2.85]], (a, b, c, d) => box([b - a, d - c, T], [(a + b) / 2, (c + d) / 2, W - 0.09]));
    box([T, 4.3, 2 * W], [-D + 0.1, 1.75, 0]);
    box([0.08, 1.2, 2 * W + 0.3], [0.08, 4.8, 0]);
    box([0.08, 0.45, 7.4], [0.08, 5.6, 0]);
    box([D + 0.3, 0.1, 2 * W + 0.5], [-D / 2 - 0.15, 4.56 - (0.075 * D) / 2, 0], 0.075);
    // Window bars
    for (const c of [-2.975, 2.975]) {
      for (let i = 1; i < 3; i++) box([0.05, 1.95, 0.035], [-0.06, 1.72, c - 1.375 + i * 0.917]);
      box([0.05, 0.035, 2.75], [-0.06, 1.72, c]);
    }
    // The awning, and what's under it
    box([2.05, 0.04, 2 * W - 0.1], [1.05, 3.03, 0], -0.353);
    box([0.03, 0.22, 2 * W - 0.1], [2.0, 2.6, 0]);
    box([0.6, 0.18, 1.8], [0.6, F + 0.75, 3], 0.4);
    box([0.03, 0.26, 1.7], [0.38, F + 1.2, 3]);
    box([0.6, 0.9, 0.6], [0.6, F + 0.45, -3]);
    box([0.1, 1.2, 0.85], [2.3, 0.75, -1.8]);
    // Furniture the sun can reach
    for (const y of [0.43, 0.92, 1.41, 1.9]) box([2.75, 0.05, 0.56], [-2.93, F + y, -2.35]);
    box([2.6, 0.25, 0.35], [-2.93, F + 1.05, -2.35]);
    box([0.62, 0.5, 2.7], [-0.55, F + 0.32, -2.95]);
    box([1.9, 0.05, 0.9], [-3, F + 0.76, 2.45]);
    box([0.4, 1.4, 0.4], [-0.95, F + 0.85, 3.1]);
    box([1.2, 1.8, 0.04], [-4.25, F + 1.43, 3.55]);
    box([0.6, 1.05, 4.9], [-6.15, F + 0.52, -1.075]);
  },
};

export const HOUSE_SHAPES: Record<string, HouseShape> = { saloon, clinic, store };
