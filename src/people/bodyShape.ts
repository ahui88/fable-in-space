// ─────────────────────────────────────────────────────────────────────────────
// BODY SHAPE — makes a character thicker, thinner, younger or older.
//
// A model comes with one body. We compute others from it: every vertex knows
// which bones move it, so "bigger arms" means "push the vertices that follow the
// arm bones away from the middle of the arm". The bones stay where they are,
// so every animation keeps working and a hand still holds its weapon.
//
// The results are "morph targets": the graphics card blends between the normal
// body and these at almost no cost. No Babylon in here, so it's easy to test.
// ─────────────────────────────────────────────────────────────────────────────

export type Region = "arm" | "hand" | "leg" | "foot" | "torso" | "neck" | "head";
/** How thick each part gets. 1 = unchanged. */
export type Shape = Partial<Record<Region, number>>;
type Vec = readonly [number, number, number];

export interface BoneInfo {
  region: Region | null;
  /** The bone's line in the model's rest pose: from its joint toward the next one. */
  start: Vec;
  end: Vec;
}

export const SHAPES = {
  bulky: { arm: 1.42, hand: 1.15, leg: 1.28, foot: 1.1, torso: 1.22, neck: 1.35, head: 1.03 },
  lean: { arm: 0.72, hand: 0.9, leg: 0.76, foot: 0.92, torso: 0.8, neck: 0.78, head: 0.98 },
  young: { arm: 0.78, hand: 0.92, leg: 0.8, foot: 0.95, torso: 0.76, neck: 0.75, head: 1.2 },
  old: { arm: 0.76, hand: 1.04, leg: 0.8, foot: 1, torso: 0.97, neck: 0.8, head: 1.02 },
} satisfies Record<string, Shape>;

/**
 * New vertex positions for a shape.
 * @param positions x, y, z per vertex, in the rest pose
 * @param influences which bones move each vertex (4 per vertex) and how much
 */
export function reshape(positions: ArrayLike<number>, influences: ArrayLike<number>, weights: ArrayLike<number>, bones: readonly BoneInfo[], shape: Shape): Float32Array {
  const out = Float32Array.from(positions);
  for (let v = 0; v < positions.length / 3; v++) {
    const p: Vec = [positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]];
    for (let k = 0; k < 4; k++) {
      let weight = weights[v * 4 + k];
      const bone = bones[influences[v * 4 + k]];
      if (!weight || !bone?.region) continue;
      // The back of the head follows the neck a little. Growing with it would push skin through the hair.
      if (bone.region === "neck") weight *= Math.min(1, Math.max(0, (weight - 0.35) / 0.4));
      const grow = (shape[bone.region] ?? 1) - 1;
      if (grow === 0) continue;
      // Heads, hands and feet grow in every direction, limbs only outward (longer limbs would leave the skeleton).
      const wholePart = bone.region === "head" || bone.region === "hand" || bone.region === "foot";
      const from = wholePart ? bone.start : closestOnLine(p, bone.start, bone.end);
      for (let i = 0; i < 3; i++) out[v * 3 + i] += weight * grow * (p[i] - from[i]);
    }
  }
  return out;
}

function closestOnLine(p: Vec, a: Vec, b: Vec): Vec {
  const d: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const length2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  if (length2 < 1e-9) return a;
  const t = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / length2;
  return [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];
}

/** How strongly each shape applies, for a build (-1 lean .. 1 bulky) and an age (-1 young .. 1 old). */
export function shapeWeights(build: number, age: number): Record<keyof typeof SHAPES, number> {
  return { bulky: Math.max(0, build), lean: Math.max(0, -build), young: Math.max(0, -age), old: Math.max(0, age) };
}
