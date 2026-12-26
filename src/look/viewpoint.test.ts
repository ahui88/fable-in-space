import { describe, expect, it } from "vitest";
import { SEEING, VIEWS } from "../config/viewData";
import type { Air } from "../world/place";
import { airSeen, viewAt, Viewpoint } from "./viewpoint";

const run = (v: Viewpoint, seconds: number, good: number) => {
  for (let i = 0; i < seconds * 60; i++) v.tick(1 / 60, good);
};

describe("how the hero sees the world", () => {
  it("starts as it is, and small sins don't change it", () => {
    const v = new Viewpoint();
    v.settle(0);
    run(v, 5, -10);
    expect(Viewpoint.goal(-10)).toBe(0);
    expect(v.mood).toBeCloseTo(0, 1);
  });
  it("drifts slowly, and arrives", () => {
    const v = new Viewpoint();
    v.settle(0);
    run(v, 1 / 60, 9);
    for (const g of [18, 27, 36, 45, 54, 63, 72, 81]) run(v, 1 / 60, g); // small steps: no jolts
    run(v, SEEING.drift / 2, 81);
    expect(v.mood).toBeGreaterThan(0.45);
    expect(v.mood).toBeLessThan(0.55);
    run(v, SEEING.drift, 81);
    expect(v.mood).toBe(1);
  });
  it("jolts at a big deed, and settles again", () => {
    const v = new Viewpoint();
    v.settle(0);
    v.tick(1 / 60, -14);
    expect(v.mood).toBeLessThan(-0.25);
    run(v, SEEING.shock.fade + 1, -14);
    expect(v.mood).toBeCloseTo(0, 5); // -14 isn't enough to stay that way
  });
  it("remembers when a game is loaded, without drifting there first", () => {
    const v = new Viewpoint();
    v.settle(-100);
    expect(v.mood).toBe(-1);
  });
  it("can be switched off, and back on where it was", () => {
    const v = new Viewpoint();
    v.settle(100);
    v.on = false;
    expect(v.mood).toBe(0);
    v.on = true;
    expect(v.mood).toBe(1);
  });
  it("is exactly the written view at both ends and in the middle, and in between in between", () => {
    expect(viewAt(-1)).toEqual(VIEWS.wicked);
    expect(viewAt(1)).toEqual(VIEWS.good);
    expect(viewAt(0)).toMatchObject({ wear: VIEWS.plain.wear, tinted: 0, exposure: VIEWS.plain.exposure });
    const half = viewAt(-0.5);
    expect(half.wear).toBeCloseTo((VIEWS.plain.wear + VIEWS.wicked.wear) / 2);
  });
  it("never makes a place so dark or hazy that you can't fight in it", () => {
    const air: Air = { background: [0.5, 0.5, 0.5], fog: { density: 0.008, color: [0.9, 0.7, 0.5] }, sky: { strength: 1, color: [1, 1, 1], ground: [0.4, 0.3, 0.3] }, sun: { strength: 1, color: [1, 0.8, 0.6], direction: [0, -1, 0] } };
    for (let m = -1; m <= 1; m += 0.25) {
      const v = viewAt(m);
      const seen = airSeen(air, v);
      expect(seen.fog.density).toBeLessThan(0.012);
      expect(seen.sky.strength * v.light * v.exposure).toBeGreaterThan(0.8);
      expect(Math.max(...seen.fog.color)).toBeCloseTo(0.9); // tinted, not darkened
      for (const c of [...seen.fog.color, ...seen.sun.color, ...seen.sky.color]) expect(c).toBeLessThanOrEqual(1);
    }
  });
});
