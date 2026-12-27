import { describe, expect, it } from "vitest";
import { foldSword, STEP, swordLength } from "./swordFold";

describe("the folding sword", () => {
  it("is a straight row of plates when open, with a slight curve", () => {
    const plates = foldSword(1, false);
    expect(plates.map((p) => p.plate)).toEqual([1, 2, 3, 4, 5, 6, 7, 10]);
    plates.forEach((p, i) => {
      if (i > 0) expect(p.z - plates[i - 1].z).toBeCloseTo(STEP, 3);
      expect(p.size).toBe(1);
      expect(Math.abs(p.y)).toBeLessThan(0.02);
    });
  });

  it("is about 90 cm from hand to tip, and a quarter more blade with the upgrade", () => {
    expect(swordLength(false)).toBeGreaterThan(0.85);
    expect(swordLength(false)).toBeLessThan(0.95);
    const blade = (isLong: boolean) => swordLength(isLong) - foldSword(1, isLong)[0].z;
    expect(blade(true) / blade(false)).toBeCloseTo(1.25, 1);
  });

  it("is gone when closed", () => {
    for (const p of foldSword(0, true)) expect(p.size).toBe(0);
  });

  it("lies in one stack before it slides into the hilt", () => {
    for (const p of foldSword(0.2, true)) {
      const middle = p.z + (Math.cos(p.turn) * p.size * STEP) / 2;
      expect(Math.abs(middle - 0.2)).toBeLessThan(0.035);
    }
  });

  it("moves smoothly: no plate ever jumps", () => {
    for (const isLong of [false, true]) {
      let before = foldSword(1, isLong);
      for (let open = 0.998; open > 0.001; open -= 0.002) {
        const now = foldSword(open, isLong);
        now.forEach((p, i) => expect(Math.hypot(p.x - before[i].x, p.y - before[i].y, p.z - before[i].z)).toBeLessThan(0.03));
        before = now;
      }
    }
  });
});
