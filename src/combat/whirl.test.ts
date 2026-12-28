// Tests for placing the Gravity Well and circling it (issue #56). Run `npm test`.

import { describe, expect, it } from "vitest";
import { GRAVITY_WELL } from "../config/combatData";
import { Vector3 } from "../core/babylon";
import { turnSlots, whirlVelocity, withinReach } from "./whirl";

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);
const { castRange, orbit, pullSpeed } = GRAVITY_WELL;

describe("placing", () => {
  it("goes exactly where you point when that's in range", () => {
    expect(withinReach(at(1, 0, 1), at(4, 0, 5))).toEqual({ spot: at(4, 0, 5), isLimited: false });
  });

  it("stops at the limit, in the direction you point", () => {
    const { spot, isLimited } = withinReach(at(2, 0, 0), at(2, 7, 90));
    expect(isLimited).toBe(true);
    expect(spot.x).toBeCloseTo(2);
    expect(spot.z).toBeCloseTo(castRange);
  });
});

describe("circling", () => {
  const run = (angles: number[], seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 60) angles = turnSlots(angles, 1 / 60);
    return angles.map((a) => ((a % 6.2832) + 6.2832) % 6.2832).sort((a, b) => a - b);
  };

  it.each([2, 3, 5])("%i robots caught in the same spot end up apart", (n) => {
    const a = run(Array(n).fill(1), 1.5);
    const gaps = a.map((x, i) => (i ? x - a[i - 1] : x + 6.2832 - a[n - 1]));
    expect(Math.min(...gaps)).toBeGreaterThan(Math.min(1.2, 6.2832 / n) * 0.6);
  });

  it("carries a robot in, up and around, never faster than the pull", () => {
    const ground = at(0, 0, 0);
    const p = at(5, 0.75, 0);
    let angles = [Math.PI / 2];
    let fastest = 0;
    for (let i = 0; i < 90; i++) {
      angles = turnSlots(angles, 1 / 60);
      const v = whirlVelocity(ground, p, 0.75, angles[0], i / 60);
      fastest = Math.max(fastest, v.length());
      p.addInPlace(v.scale(1 / 60));
    }
    expect(fastest).toBeLessThanOrEqual(pullSpeed + 1e-6);
    expect(Math.hypot(p.x, p.z)).toBeGreaterThan(orbit.radius * 0.5);
    expect(Math.hypot(p.x, p.z)).toBeLessThan(orbit.radius * 1.3);
    expect(p.y).toBeGreaterThan(1.2);
  });
});
