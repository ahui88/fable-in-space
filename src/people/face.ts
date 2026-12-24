// ─────────────────────────────────────────────────────────────────────────────
// FACE — gives the one face each body comes with another shape.
//
// It works like pushing clay with a fingertip. Each push has a place, a size and a
// direction; the skin right there moves most and the skin around it follows. A face
// is a few of those pushes, stronger or weaker. No Babylon in here.
// ─────────────────────────────────────────────────────────────────────────────

export interface Face {
  /** 1: full cheeks, soft wide jaw, short chin. -1: narrow and angular. */
  round?: number;
  /** 1: a broad smile. -1: a scowl. */
  smile?: number;
  /** 1: wider, softer nose with a lower bridge. -1: narrow and sharp. */
  nose?: number;
  /** 1: narrower eyes. -1: wide open. */
  eyes?: number;
  /** 1: relaxed brows. 0: the pack's heavy frown. */
  brows?: number;
  /** No stubble: the skin picture comes with a five o'clock shadow. */
  shaven?: boolean;
}

interface Push {
  /** On his left half, in meters on the man's body. The other half does the same, mirrored. */
  at: readonly [number, number, number];
  size: number;
  by: readonly [number, number, number];
}

const PUSHES: Record<"round" | "smile" | "nose" | "eyes", Push[]> = {
  round: [
    { at: [0.056, 1.645, 0.05], size: 0.036, by: [0.009, 0, 0.005] },
    { at: [0.052, 1.604, 0.03], size: 0.034, by: [0.012, 0.002, 0.002] },
    { at: [0, 1.582, 0.075], size: 0.026, by: [0, 0.007, -0.003] },
  ],
  smile: [
    { at: [0.026, 1.622, 0.085], size: 0.013, by: [0.008, 0.008, -0.004] },
    { at: [0.043, 1.65, 0.078], size: 0.02, by: [0.001, 0.004, 0.006] },
    { at: [0.032, 1.69, 0.082], size: 0.009, by: [0, 0.0018, 0.001] },
  ],
  nose: [
    { at: [0.013, 1.654, 0.1], size: 0.012, by: [0.005, 0, 0] },
    { at: [0, 1.658, 0.114], size: 0.016, by: [0, 0, -0.006] },
    { at: [0, 1.688, 0.098], size: 0.016, by: [0, 0, -0.004] },
  ],
  eyes: [{ at: [0.034, 1.709, 0.082], size: 0.009, by: [0, -0.0032, 0] }],
};
/** Where the brows sit, and where they start and end sideways. */
const BROW = { y: 1.71, inner: 0.008, outer: 0.062 };

/**
 * New vertex positions for a face.
 * @param drop how much lower this body's face sits than the man's
 * @param isBrows the brows are a piece of their own, and also change by themselves
 */
export function sculpt(positions: ArrayLike<number>, face: Face, drop = 0, isBrows = false): Float32Array {
  const out = Float32Array.from(positions);
  for (let v = 0; v < out.length; v += 3) {
    const [x, y, z] = [positions[v], positions[v + 1] + drop, positions[v + 2]];
    if (y < 1.5) continue;
    const side = x < 0 ? -1 : 1;
    for (const key of ["round", "smile", "nose", "eyes"] as const) {
      const strength = face[key] ?? 0;
      if (strength === 0) continue;
      for (const p of PUSHES[key]) {
        const d2 = (Math.abs(x) - p.at[0]) ** 2 + (y - p.at[1]) ** 2 + (z - p.at[2]) ** 2;
        const share = strength * Math.exp(-d2 / (p.size * p.size));
        out[v] += p.by[0] * share * side * Math.min(1, Math.abs(x) / 0.004); // the middle line stays in the middle
        out[v + 1] += p.by[1] * share;
        out[v + 2] += p.by[2] * share;
      }
    }
    const relaxed = isBrows ? face.brows ?? 0 : 0;
    if (relaxed > 0) {
      const outward = Math.min(1, Math.max(0, (Math.abs(x) - BROW.inner) / (BROW.outer - BROW.inner)));
      out[v + 1] += relaxed * ((BROW.y - y) * 0.35 + 0.0022 * (1 - outward) + 0.0015);
    }
  }
  return out;
}
