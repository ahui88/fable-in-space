// SHAPES — a box like in real life: no edge is perfectly sharp, so every edge catches a line of light.
//
// It has the same 24 corners as a plain box, pulled in a little, with strips in between. The
// strips blend from one side's light to the next, which the eye reads as a rounded edge.

import { Mesh, type Scene } from "../core/babylon";
import { VertexData } from "../core/babylonModels";

export function softBox(name: string, w: number, h: number, d: number, scene: Scene, round = 0.035): Mesh {
  const r = Math.min(round, 0.22 * Math.min(w, h, d));
  const half = [w / 2, h / 2, d / 2];
  const positions: number[] = [];
  const normals: number[] = [];
  const index = new Map<string, number>();
  // Every corner of the box is three points: one for each side that meets there.
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (const side of [0, 1, 2]) {
    index.set([x, y, z, side].join(), positions.length / 3);
    const s = [x, y, z];
    positions.push(...s.map((v, i) => v * (half[i] - (i === side ? 0 : r))));
    normals.push(...s.map((v, i) => (i === side ? v : 0)));
  }
  const at = (s: number[], side: number) => index.get([...s, side].join()) as number;
  const indices: number[] = [];
  /** Two triangles, turned so that they face away from the middle. */
  const face = (points: number[]) => {
    const p = points.map((i) => positions.slice(i * 3, i * 3 + 3));
    const [u, v] = [p[1].map((c, i) => c - p[0][i]), p[2].map((c, i) => c - p[0][i])];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const middle = [0, 1, 2].map((i) => p.reduce((sum, q) => sum + q[i], 0));
    // Babylon counts corners clockwise, seen from outside.
    const list = n[0] * middle[0] + n[1] * middle[1] + n[2] * middle[2] > 0 ? [...points].reverse() : points;
    for (let i = 2; i < list.length; i++) indices.push(list[0], list[i - 1], list[i]);
  };
  for (const side of [0, 1, 2]) {
    const [a, b] = [0, 1, 2].filter((i) => i !== side);
    const corner = (s: number, i: number, j: number) => {
      const c = [0, 0, 0];
      [c[side], c[a], c[b]] = [s, i, j];
      return c;
    };
    for (const s of [-1, 1]) face([corner(s, -1, -1), corner(s, 1, -1), corner(s, 1, 1), corner(s, -1, 1)].map((c) => at(c, side)));
    // The edges that run along this direction, between the two other sides
    for (const i of [-1, 1]) for (const j of [-1, 1]) {
      const [low, high] = [corner(-1, i, j), corner(1, i, j)];
      face([at(low, a), at(high, a), at(high, b), at(low, b)]);
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) face([0, 1, 2].map((side) => at([x, y, z], side)));
  const m = new Mesh(name, scene);
  const data = new VertexData();
  [data.positions, data.normals, data.indices, data.uvs] = [positions, normals, indices, new Array((positions.length / 3) * 2).fill(0)];
  data.applyToMesh(m);
  return m;
}
