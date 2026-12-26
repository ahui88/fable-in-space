// CANVAS ART — the painted sky and ground of Still Life: thousands of strokes on two big pictures.
//
// A picture is a function: for a spot, which color, and which way the brush runs. The strokes
// are then put down at random, big ones first. Because they come one after the other, a sky can
// be painted while you stand under it.

import type { Paint } from "../config/paintData";
import { random } from "./place";

export interface Stroke {
  color: string;
  /** Radians. */
  turn: number;
  /** 1 = usual. */
  size?: number;
}
/** @returns null: leave the canvas bare here */
export type Picture = (x: number, y: number, chance: () => number) => Stroke | null;

const mix = (a: string, b: string, t: number): string => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [u, v] = [p(a), p(b)];
  return `#${u.map((x, i) => Math.round(x + (v[i] - x) * Math.min(1, Math.max(0, t))).toString(16).padStart(2, "0")).join("")}`;
};
const pick = (c: () => number, ...all: string[]) => all[Math.floor(c() * all.length)];
export const PAPER = "#ece3cf";

/** Puts strokes on a canvas, a few at a time. */
export class Strokes {
  private left = 0;
  private chance: () => number;
  constructor(private readonly ctx: CanvasRenderingContext2D, private readonly w: number, private readonly h: number, private readonly picture: Picture, private readonly count: number, private readonly length: number, seed: number, private readonly wraps = false) {
    this.chance = random(seed);
    this.left = count;
  }

  get isDone(): boolean {
    return this.left <= 0;
  }

  paint(n: number): void {
    const { ctx, w, h, chance, wraps } = this;
    ctx.lineCap = "round";
    for (; n > 0 && this.left > 0; n--, this.left--) {
      const [x, y] = [chance() * w, chance() * h];
      const s = this.picture(x / w, y / h, chance);
      if (!s) continue;
      // The first fifth covers the ground, the rest draws on top of it.
      const big = this.left > this.count * 0.8 ? 2.6 : 1;
      const long = this.length * big * (s.size ?? 1) * (0.7 + chance() * 0.7);
      const wide = long * (0.24 + chance() * 0.1);
      const [dx, dy] = [(Math.cos(s.turn) * long) / 2, (Math.sin(s.turn) * long) / 2];
      const bend = (chance() - 0.5) * long * 0.3;
      for (const shift of wraps ? [0, x < long ? w : x > w - long ? -w : 0] : [0]) {
        // Three bristles, each a little lighter or darker.
        for (let b = -1; b <= 1; b++) {
          ctx.strokeStyle = mix(s.color, b < 0 ? "#fff6e0" : "#1c1830", b === 0 ? 0 : 0.09 + chance() * 0.07);
          ctx.lineWidth = b === 0 ? wide : wide * 0.36;
          const [ox, oy] = [-Math.sin(s.turn) * b * wide * 0.33 + shift, Math.cos(s.turn) * b * wide * 0.33];
          ctx.beginPath();
          ctx.moveTo(x - dx + ox, y - dy + oy);
          ctx.quadraticCurveTo(x - (dy / long) * bend * 2 + ox, y + (dx / long) * bend * 2 + oy, x + dx + ox, y + dy + oy);
          ctx.stroke();
        }
      }
    }
  }
}

// ── Skies ────────────────────────────────────────────────────────────────────
// x goes round the horizon (0.75 is straight ahead when you leave the ship), y from the top down; the horizon is at 0.5.

/** Rings around a light, like in that one everybody has on a mug. */
function swirl(x: number, y: number, cx: number, cy: number, reach: number): { t: number; turn: number } {
  const [dx, dy] = [(x - cx) * 2, y - cy];
  const d = Math.hypot(dx, dy);
  return { t: Math.max(0, 1 - d / reach), turn: Math.atan2(dy, dx) + Math.PI / 2 };
}

const SKIES: Record<Paint<"sky">, Picture> = {
  dawn: (x, y, c) => {
    const sun = swirl(x, y, 0.72, 0.45, 0.42);
    const band = Math.min(1, y / 0.5);
    let color = band < 0.35 ? pick(c, "#5a86b8", "#6f9ac4", "#86a8cc") : band < 0.62 ? pick(c, "#c79ab8", "#dba6b0", "#a9a8cc") : band < 0.85 ? pick(c, "#f0b48a", "#f4c79a", "#e89a8a") : pick(c, "#fbdc96", "#f8c878", "#f6b070");
    if (sun.t > 0.86) color = pick(c, "#fff8d8", "#fff0b0");
    else if (sun.t > 0.3) color = mix(color, pick(c, "#ffe38a", "#ffcf6a", "#ffb35a"), sun.t * 1.1);
    return { color, turn: sun.t > 0.25 ? sun.turn : Math.sin(x * 21 + y * 9) * 0.28, size: 1 };
  },
  storm: (x, y, c) => {
    const eye = swirl(x, y, 0.8, 0.27, 0.34);
    const other = swirl(x, y, 0.4, 0.3, 0.3);
    const near = eye.t > other.t ? eye : other;
    let color = pick(c, "#2f3d5a", "#3c4e6e", "#4d6280", "#27324c");
    if (y > 0.4) color = pick(c, "#6d7f88", "#8a9a92", "#5a6d7c");
    if (near.t > 0.12) color = mix(color, pick(c, "#93a9bc", "#1c2438", "#b9c8cc"), 0.35 + near.t * 0.4);
    // Two forks of lightning, straight down
    for (const [bx, s] of [[0.655, 1], [0.86, 2]] as const) {
      const wander = Math.sin(y * 70 * s) * 0.004 + Math.sin(y * 31 + s) * 0.006;
      if (y > 0.2 && y < 0.5 && Math.abs(x - bx - wander) < 0.0022) return { color: "#fffbe0", turn: Math.PI / 2 + 0.3 * Math.sin(y * 60), size: 0.5 };
    }
    return { color, turn: near.t > 0.08 ? near.turn : -0.25 + Math.sin(x * 14) * 0.3 };
  },
  moons: (x, y, c) => {
    const one = swirl(x, y, 0.69, 0.24, 0.17);
    const two = swirl(x, y, 0.8, 0.31, 0.11);
    const near = one.t > two.t ? one : two;
    let color = pick(c, "#1f3a6e", "#27488a", "#183058", "#33589a");
    if (y > 0.38) color = pick(c, "#4a78a8", "#6a94b4", "#3a6494");
    if (near.t > 0.62) return { color: near === one ? pick(c, "#fff3c0", "#ffe9a0") : pick(c, "#ffe0c8", "#f8cdb4"), turn: near.turn };
    if (near.t > 0.05) color = mix(color, pick(c, "#ffe9a0", "#c8d8c0", "#8fb4d0"), near.t);
    // Stars with halos of their own
    for (let i = 0; i < 13; i++) {
      const s = swirl(x, y, (i * 0.377 + 0.03) % 1, 0.07 + ((i * 0.61) % 1) * 0.28, 0.035);
      if (s.t > 0.55) return { color: "#fff6d0", turn: s.turn, size: 0.5 };
      if (s.t > 0) return { color: mix(color, "#e8dca0", s.t), turn: s.turn, size: 0.6 };
    }
    return { color, turn: near.t > 0.05 ? near.turn : Math.sin(x * 17 + y * 6) * 0.5 };
  },
};

/** The sky as Ida left it: a mild afternoon that stops halfway. */
const unfinished: Picture = (x, y, c) => {
  const edge = 0.63 + Math.sin(y * 23) * 0.012 + (c() - 0.5) * 0.05;
  const end = 0.93 + (c() - 0.5) * 0.04;
  if (x > edge && x < end) return null;
  const band = y / 0.5;
  return { color: band < 0.5 ? pick(c, "#86b0cc", "#9cc0d4", "#78a4c4") : pick(c, "#c4d8d4", "#dce4d0", "#b4ccd0"), turn: Math.sin(x * 19) * 0.25 };
};

export function skyStrokes(ctx: CanvasRenderingContext2D, w: number, h: number, sky: Paint<"sky"> | null): Strokes {
  if (!sky) {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);
    // Where something was going to be: a circle, a line, a question.
    ctx.strokeStyle = "#9a9080";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w * 0.76, h * 0.34, h * 0.06, 0, 7);
    ctx.moveTo(w * 0.63, h * 0.46);
    ctx.quadraticCurveTo(w * 0.75, h * 0.42, w * 0.93, h * 0.47);
    ctx.stroke();
  }
  return new Strokes(ctx, w, h * 0.62, (x, y, c) => (sky ? SKIES[sky] : unfinished)(x, y * 0.62, c), 11000, 46, sky ? 11 : 5, true);
}

// ── The ground ───────────────────────────────────────────────────────────────

/** Half the side of the painted square, in meters. */
export const GROUND = 48;
export const LAKE = { x: 0, z: 21, r: 11.5, hole: 5.6 };
/** The painting ends here; after that comes bare canvas, and then the frame. */
export const EDGE = 29;

const meadow: Picture = (u, v, c) => {
  const [x, z] = [(u * 2 - 1) * GROUND, (1 - v * 2) * GROUND];
  const rough = Math.sin(x * 0.9) * 0.6 + Math.sin(z * 1.3 + x) * 0.5;
  if (Math.max(Math.abs(x), Math.abs(z + 5) * 0.79) > EDGE - 1.2 + rough) return null;
  const lake = Math.hypot(x - LAKE.x, (z - LAKE.z) * 1.15);
  if (lake < LAKE.hole + rough * 0.3) return null;
  if (lake < LAKE.r) return { color: pick(c, "#3f7fa0", "#5a9ab4", "#2f6a90", "#7fb8c4", "#a4d0cc"), turn: Math.atan2(-(z - LAKE.z), x - LAKE.x) + Math.PI / 2, size: 0.8 };
  if (lake < LAKE.r + 1.3) return { color: pick(c, "#d8c48a", "#c9b078", "#e4d4a0"), turn: Math.atan2(-(z - LAKE.z), x - LAKE.x) + Math.PI / 2, size: 0.6 };
  // The path from the ship to the lake winds a little.
  const path = Math.abs(x - Math.sin(z * 0.16) * 2.6);
  if (z < LAKE.z - 11 && path < 1.7) return { color: pick(c, "#d9b98a", "#c8a274", "#e6cca0", "#b98f68"), turn: Math.PI / 2 + Math.cos(z * 0.16) * 0.4, size: 0.7 };
  // Wheat in the west, poppies in the east.
  if (x < -14 && z > -4 && z < 14) return { color: pick(c, "#e0b040", "#c8922c", "#f0cc6a", "#b87c28"), turn: Math.PI / 2 + Math.sin(x * 0.7 + z * 0.4) * 0.5, size: 0.75 };
  if (x > 12 && z < 0 && c() < 0.16) return { color: pick(c, "#d8402e", "#e85a3c", "#c03028"), turn: c() * 3, size: 0.32 };
  return { color: pick(c, "#5f8f3f", "#74a44a", "#4c7a3a", "#8ab456", "#3f6a3c", "#a0bc5a"), turn: Math.PI / 2 + Math.sin(x * 0.3 + z * 0.24) * 0.9, size: 0.7 };
};
const lakeHole: Picture = (u, v, c) => {
  const [x, z] = [(u * 2 - 1) * GROUND, (1 - v * 2) * GROUND];
  if (Math.hypot(x - LAKE.x, (z - LAKE.z) * 1.15) > LAKE.hole + 0.9) return null;
  return { color: pick(c, "#2f6a90", "#3f7fa0", "#4f90ac", "#285c84"), turn: Math.atan2(-(z - LAKE.z), x - LAKE.x) + Math.PI / 2, size: 0.8 };
};

export function groundStrokes(ctx: CanvasRenderingContext2D, size: number): Strokes {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, size, size);
  return new Strokes(ctx, size, size, meadow, 26000, 34, 3);
}
/** Only the hole. Most strokes miss it, so there are many. */
export function lakeStrokes(ctx: CanvasRenderingContext2D, size: number): Strokes {
  return new Strokes(ctx, size, size, lakeHole, 60000, 34, 8);
}
