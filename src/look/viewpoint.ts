// ─────────────────────────────────────────────────────────────────────────────
// VIEWPOINT — where the hero stands between "everything is filthy" and "everything shines".
//
// -1 is the most wicked way to see the world, 0 is the world as it is, 1 the best.
// It drifts slowly toward what he has done, and jolts when he does something big.
// Players can switch it off: then it's always 0. No Babylon in here.
// ─────────────────────────────────────────────────────────────────────────────

import { TRANSFORM } from "../config/transformData";
import { SEEING, VIEWS, type View } from "../config/viewData";
import { clamp, lerp } from "../core/math";
import { mixColor } from "../story/transformation";
import type { Air } from "../world/place";

export class Viewpoint {
  /** The slow part. */
  private settled = 0;
  private jolt = 0;
  private last: number | null = null;
  /** Seconds since the game was loaded. */
  age = 0;
  on = true;

  /** -1..1 */
  get mood(): number {
    return this.on ? clamp(this.settled + this.jolt, -1, 1) : 0;
  }

  /** Without the jolt: what will still be true in a minute. */
  get lasting(): number {
    return this.on ? this.settled : 0;
  }

  /** Where a hero this good (-100..100) ends up. The same steps as on his body. */
  static goal(good: number): number {
    const { from, to } = TRANSFORM.morals;
    if (Math.abs(good) <= from) return 0;
    return Math.sign(good) * clamp((Math.abs(good) - from) / (to - from), 0, 1);
  }

  /** A game was loaded: no drifting, he has always seen it like this. */
  settle(good: number): void {
    this.settled = Viewpoint.goal(good);
    this.jolt = 0;
    this.last = good;
    this.age = 0;
  }

  tick(dt: number, good: number): void {
    this.age += dt;
    const change = this.last === null ? 0 : good - this.last;
    this.last = good;
    const { perPoint, most, fade } = SEEING.shock;
    if (Math.abs(change) >= SEEING.shockFrom) this.jolt = clamp(change * perPoint, -most, most);
    this.jolt -= Math.sign(this.jolt) * Math.min(Math.abs(this.jolt), (most / fade) * dt);
    const goal = Viewpoint.goal(good);
    this.settled += clamp(goal - this.settled, -dt / SEEING.drift, dt / SEEING.drift);
  }
}

/** What a mood looks like. */
export function viewAt(mood: number): View {
  const end = mood < 0 ? VIEWS.wicked : VIEWS.good;
  const t = Math.min(1, Math.abs(mood));
  if (t === 1) return end;
  const out = { ...VIEWS.plain } as Record<string, number | string>;
  for (const [key, plain] of Object.entries(VIEWS.plain)) {
    const there = end[key as keyof View];
    out[key] = typeof plain === "number" ? lerp(plain, there as number, t) : there; // a tint fades in by its strength
  }
  return out as unknown as View;
}

type Three = [number, number, number];
const parts = (hex: string): Three => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Three;

/** Light and weather, as he sees them. */
export function airSeen(a: Air, v: View): Air {
  const tint = parts(v.tint);
  // Tinting keeps things as bright as they were.
  const seen = (c: Three, share = v.tinted): Three => {
    const [was, will] = [Math.max(...c), Math.max(...tint)];
    const mixed = c.map((x, i) => lerp(x, (tint[i] / will) * was, share));
    const now = Math.max(...mixed);
    return mixed.map((x) => (now > 0 ? (x / now) * was : 0)) as Three;
  };
  return {
    background: seen(a.background),
    fog: { density: a.fog.density * v.haze, color: seen(a.fog.color) },
    sky: { strength: a.sky.strength * v.ambient, color: seen(a.sky.color, v.tinted * 0.6), ground: seen(a.sky.ground, v.tinted * 0.6) },
    sun: { strength: a.sun.strength * v.sun, color: seen(a.sun.color, v.tinted * 0.4), direction: a.sun.direction },
    look: a.look,
  };
}

/** For colors that aren't lit, like a sky. */
export const hexSeen = (hex: string, v: View): string => {
  // A tint as bright as the color itself: black stays black.
  const bright = (h: string) => Math.max(...parts(h));
  return mixColor(hex, mixColor("#000000", v.tint, Math.min(1, bright(hex) / Math.max(0.01, bright(v.tint)))), v.tinted);
};
