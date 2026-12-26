// ─────────────────────────────────────────────────────────────────────────────
// GARMENT — cuts loose clothing out of a body.
//
// A shirt is a copy of the body's upper half, pushed outward and smoothed until the
// muscles are gone, with a straight hem. It keeps following the same bones, so it bends
// with every animation and never needs to be modeled or animated. No Babylon in here.
// ─────────────────────────────────────────────────────────────────────────────

export interface BodyData {
  positions: ArrayLike<number>;
  normals: ArrayLike<number>;
  indices: ArrayLike<number>;
  /** Which bones move each vertex (4 per vertex) and how much. */
  influences: ArrayLike<number>;
  weights: ArrayLike<number>;
  boneNames: string[];
}

export interface Cut {
  /** The vertices it covers. `share` says how much a vertex belongs to bones with matching names. */
  covers: (x: number, y: number, z: number, share: (bones: RegExp) => number) => boolean;
  /** Distance from the skin in meters, at a height. */
  loose: (y: number) => number;
  /** Cut off straight at these heights. */
  hem?: number;
  top?: number;
  /** Stays at least this far off the skin. Each layer needs more than the one below, or that would poke through. */
  gap: number;
  /** Rounds of smoothing. 0 follows every muscle. */
  smooth: number;
}

export interface Garment {
  positions: Float32Array;
  normals: Float32Array;
  influences: Float32Array;
  weights: Float32Array;
  indices: number[];
}

export function cutGarment(body: BodyData, cut: Cut): Garment {
  const { positions, normals, influences, weights, boneNames } = body;
  const inside = (v: number): boolean => {
    const share = (test: RegExp) => [0, 1, 2, 3].reduce((sum, k) => sum + (test.test(boneNames[influences[v * 4 + k]] ?? "") ? weights[v * 4 + k] : 0), 0);
    return cut.covers(positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2], share);
  };
  const covered = Array.from({ length: positions.length / 3 }, (_, v) => inside(v));

  // Vertices at the same place (the model has seams) become one, or the cloth would tear there.
  const ids = new Map<string, number>();
  const source: number[] = [];
  const indices: number[] = [];
  for (let t = 0; t < body.indices.length; t += 3) {
    const tri = [body.indices[t], body.indices[t + 1], body.indices[t + 2]];
    const count = tri.filter((v) => covered[v]).length;
    // Triangles across a straight hem stay, and are cut to it below. Elsewhere the edge just ends.
    const acrossHem = count > 0 && tri.every((v) => covered[v] || positions[v * 3 + 1] < (cut.hem ?? -9) || positions[v * 3 + 1] > (cut.top ?? 9));
    if (!acrossHem) continue;
    for (const v of tri) {
      const key = [0, 1, 2].map((k) => Math.round(positions[v * 3 + k] * 5000)).join();
      let id = ids.get(key);
      if (id === undefined) {
        id = source.length;
        ids.set(key, id);
        source.push(v);
      }
      indices.push(id);
    }
  }

  const n = source.length;
  const at = new Float32Array(n * 3);
  source.forEach((v, i) => {
    const by = cut.loose(positions[v * 3 + 1]);
    for (let k = 0; k < 3; k++) at[i * 3 + k] = positions[v * 3 + k] + normals[v * 3 + k] * by;
  });
  smooth(at, indices, cut.smooth);
  source.forEach((v, i) => {
    let gap = 0;
    for (let k = 0; k < 3; k++) gap += (at[i * 3 + k] - positions[v * 3 + k]) * normals[v * 3 + k];
    if (gap < cut.gap) for (let k = 0; k < 3; k++) at[i * 3 + k] += normals[v * 3 + k] * (cut.gap - gap);
    if (cut.hem !== undefined) at[i * 3 + 1] = Math.max(at[i * 3 + 1], cut.hem);
    if (cut.top !== undefined) at[i * 3 + 1] = Math.min(at[i * 3 + 1], cut.top);
  });

  const four = (data: ArrayLike<number>) => Float32Array.from(source.flatMap((v) => [0, 1, 2, 3].map((k) => data[v * 4 + k])));
  const out = facing(at, indices);
  // The new normals must point the same way as the skin's.
  let agree = 0;
  source.forEach((v, i) => (agree += Math.sign(out[i * 3] * normals[v * 3] + out[i * 3 + 1] * normals[v * 3 + 1] + out[i * 3 + 2] * normals[v * 3 + 2])));
  if (agree < 0) for (let i = 0; i < out.length; i++) out[i] = -out[i];
  return { positions: at, normals: out, influences: four(influences), weights: four(weights), indices };
}

/** Pull every point toward the middle of its neighbors. Points on an edge only listen to that edge. */
function smooth(at: Float32Array, indices: number[], rounds: number): void {
  const n = at.length / 3;
  const uses = new Map<number, number>();
  const edge = (a: number, b: number) => Math.min(a, b) * n + Math.max(a, b);
  for (let t = 0; t < indices.length; t += 3) for (let k = 0; k < 3; k++) {
    const e = edge(indices[t + k], indices[t + ((k + 1) % 3)]);
    uses.set(e, (uses.get(e) ?? 0) + 1);
  }
  const near: number[][] = Array.from({ length: n }, () => []);
  const rim: number[][] = Array.from({ length: n }, () => []);
  for (const [e, count] of uses) {
    const a = Math.floor(e / n);
    const b = e % n;
    near[a].push(b);
    near[b].push(a);
    if (count === 1) {
      rim[a].push(b);
      rim[b].push(a);
    }
  }
  for (let r = 0; r < rounds; r++) {
    const old = at.slice();
    for (let i = 0; i < n; i++) {
      const friends = rim[i].length > 0 ? rim[i] : near[i];
      if (friends.length === 0) continue;
      for (let k = 0; k < 3; k++) {
        let sum = 0;
        for (const f of friends) sum += old[f * 3 + k];
        at[i * 3 + k] = old[i * 3 + k] * 0.4 + (sum / friends.length) * 0.6;
      }
    }
  }
}

function facing(at: Float32Array, indices: number[]): Float32Array {
  const out = new Float32Array(at.length);
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t] * 3, indices[t + 1] * 3, indices[t + 2] * 3];
    const [ux, uy, uz] = [at[b] - at[a], at[b + 1] - at[a + 1], at[b + 2] - at[a + 2]];
    const [vx, vy, vz] = [at[c] - at[a], at[c + 1] - at[a + 1], at[c + 2] - at[a + 2]];
    const face = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) out[v + k] += face[k];
  }
  for (let i = 0; i < out.length; i += 3) {
    const length = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1;
    for (let k = 0; k < 3; k++) out[i + k] /= length;
  }
  return out;
}

const HEAD_OR_HAND = /^(Head|neck|hand|index|middle|ring|pinky|thumb)/;
const ARM = /^(lowerarm|upperarm)/;
const FOREARM = /^lowerarm/;

/** A jacket hangs open at the front, wider toward the bottom, and nothing hangs between the legs. */
const isFlapGap = (x: number, y: number, z: number): boolean => Math.abs(x) < 0.05 + Math.max(0, 0.98 - y) * 0.45 && (z > 0.02 || y < 0.9);

/** The patterns. Heights are in meters on a body 1.8 m tall. */
export const CUTS = {
  shirt: { covers: (_x, y, _z, share) => share(HEAD_OR_HAND) < 0.4 && share(FOREARM) < 0.5 && y > 0.93, loose: (y) => 0.02 + 0.014 * Math.max(0, 1.15 - y) * 5, hem: 0.93, gap: 0.014, smooth: 26 },
  longShirt: { covers: (_x, y, _z, share) => share(HEAD_OR_HAND) < 0.3 && y > 0.93, loose: (y) => 0.02 + 0.014 * Math.max(0, 1.15 - y) * 5, hem: 0.93, gap: 0.014, smooth: 26 },
  boots: { covers: (_x, y) => y < 0.36, loose: (y) => (y < 0.12 ? 0.024 : 0.014), top: 0.36, gap: 0.01, smooth: 26 },
  trousers: { covers: (_x, y) => y > 0.3 && y < 1.0, loose: (y) => 0.02 + 0.02 * Math.max(0, 0.6 - y), hem: 0.3, top: 1.0, gap: 0.006, smooth: 18 },
  jacket: { covers: (x, y, z, share) => share(HEAD_OR_HAND) < 0.35 && y > 0.8 && !isFlapGap(x, y, z), loose: (y) => 0.034 + 0.12 * Math.max(0, 1.1 - y), hem: 0.8, gap: 0.028, smooth: 14 },
  vest: { covers: (x, y, z, share) => share(HEAD_OR_HAND) < 0.35 && share(ARM) < 0.72 && y > 0.86 && !isFlapGap(x, y, z), loose: (y) => 0.034 + 0.1 * Math.max(0, 1.1 - y), hem: 0.86, gap: 0.028, smooth: 14 },
  sash: { covers: (_x, y) => y > 0.9 && y < 1.07, loose: () => 0.038, hem: 0.918, top: 1.07, gap: 0.034, smooth: 16 },
  apron: { covers: (x, y, z, share) => share(ARM) < 0.3 && share(HEAD_OR_HAND) < 0.2 && y > 0.8 && y < 1.36 && z > (y > 1.05 ? 0.045 : 0.0) && Math.abs(x) < (y > 1.1 ? 0.13 : 0.3), loose: (y) => 0.034 + 0.06 * Math.max(0, 1.05 - y), hem: 0.8, top: 1.36, gap: 0.034, smooth: 16 },
} satisfies Record<string, Cut>;
export type CutName = keyof typeof CUTS;
