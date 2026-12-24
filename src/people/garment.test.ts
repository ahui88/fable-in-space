import { describe, expect, it } from "vitest";
import { cutGarment, type BodyData } from "./garment";

/** A bumpy column: rings of 48 points, every 5 cm, with every other ring sticking out like a muscle. */
function column(): BodyData {
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  for (let r = 0; r <= 20; r++) for (let k = 0; k < 48; k++) {
    const a = (k / 48) * Math.PI * 2, radius = r % 2 ? 0.2 : 0.18;
    positions.push(Math.cos(a) * radius, r * 0.05, Math.sin(a) * radius);
    normals.push(Math.cos(a), 0, Math.sin(a));
    if (r < 20) { const i = r * 48 + k, j = r * 48 + ((k + 1) % 48); indices.push(i, i + 48, j, j, i + 48, j + 48); }
  }
  const n = positions.length / 3;
  return { positions, normals, indices, influences: new Array(n * 4).fill(0), weights: Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)), boneNames: ["spine"] };
}
const radii = (p: Float32Array) => Array.from({ length: p.length / 3 }, (_, i) => Math.hypot(p[i * 3], p[i * 3 + 2]));

describe("cutGarment", () => {
  const g = cutGarment(column(), { covers: (_x, y) => y > 0.42, loose: () => 0.03, hem: 0.42, gap: 0.005, smooth: 6 });
  it("has a straight hem", () => {
    const ys = Array.from({ length: g.positions.length / 3 }, (_, i) => g.positions[i * 3 + 1]);
    expect(Math.min(...ys)).toBeCloseTo(0.42);
    expect(ys.filter((y) => y < 0.4201).length).toBe(48);
  });
  it("hides the bumps but never goes under the skin", () => {
    const middle = radii(g.positions).filter((_, i) => g.positions[i * 3 + 1] > 0.55 && g.positions[i * 3 + 1] < 0.85);
    expect(Math.max(...middle) - Math.min(...middle)).toBeLessThan(0.016);
    expect(Math.min(...middle)).toBeGreaterThan(0.18);
  });
  it("faces outward and keeps its bones", () => {
    for (let i = 0; i < g.positions.length; i += 3) expect(g.normals[i] * g.positions[i] + g.normals[i + 2] * g.positions[i + 2]).toBeGreaterThan(0);
    expect(g.weights.length).toBe((g.positions.length / 3) * 4);
  });
});
