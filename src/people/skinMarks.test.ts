import { describe, expect, it } from "vitest";
import { drawMarks, noise, powerAt, veinAt, wrinkleAt } from "./skinMarks";

describe("skin marks", () => {
  it("noise is smooth, repeatable and between -1 and 1", () => {
    for (let i = 0; i < 500; i++) {
      const p = [i * 0.37 - 40, i * 0.11, -i * 0.23] as const;
      const n = noise(...p);
      expect(Math.abs(n)).toBeLessThanOrEqual(1);
      expect(noise(...p)).toBe(n);
      expect(Math.abs(noise(p[0] + 0.001, p[1], p[2]) - n)).toBeLessThan(0.01);
    }
  });
  it("power stays off the face and is the same on both sides", () => {
    for (let i = 0; i < 200; i++) {
      expect(powerAt(0.03, 1.6 + i * 0.001, 0.08)).toBe(0);
      expect(powerAt(-0.2, 1 + i * 0.002, 0.05)).toBe(powerAt(0.2, 1 + i * 0.002, 0.05));
    }
  });
  it("wrinkles only on the front of the face, veins not on the belly", () => {
    expect(wrinkleAt(0, 1.75, -0.08)).toBe(0);
    let forehead = 0;
    for (let y = 1.735; y < 1.77; y += 0.0005) forehead = Math.max(forehead, wrinkleAt(0, y, 0.09));
    expect(forehead).toBeGreaterThan(0.6);
    for (let i = 0; i < 100; i++) expect(veinAt(i * 0.002, 1.1, 0.12)).toBeLessThan(0.001);
  });
  it("continues across a seam: two pieces of the same skin get the same line", () => {
    const quad = [0.1, 1, 0.1, 0.4, 1, 0.1, 0.1, 1.3, 0.1, 0.4, 1.3, 0.1];
    const two = drawMarks({ positions: [...quad, ...quad], uvs: [0.05, 0.05, 0.45, 0.05, 0.05, 0.45, 0.45, 0.45, 0.55, 0.55, 0.95, 0.55, 0.55, 0.95, 0.95, 0.95], indices: [0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6] }, 200);
    let lit = 0;
    for (let y = 15; y < 85; y++) for (let x = 15; x < 85; x++) {
      lit += two.power[y * 200 + x] > 100 ? 1 : 0;
      expect(Math.abs(two.power[y * 200 + x] - two.power[(y + 100) * 200 + x + 100])).toBeLessThan(3);
    }
    expect(lit).toBeGreaterThan(20);
  });
});
