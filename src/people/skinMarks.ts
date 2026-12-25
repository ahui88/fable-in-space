// ─────────────────────────────────────────────────────────────────────────────
// SKIN MARKS — lines of power, dark veins and wrinkles, drawn by a rule.
//
// A skin picture is cut up like a sewing pattern, so a line painted across it would
// break at every seam. Instead we ask for each pixel: where on the body is this? The
// rule works with that place in space, and the lines run on across every seam.
// Computed once, then only made stronger or weaker. No Babylon in here.
// ─────────────────────────────────────────────────────────────────────────────

export interface SkinMarks {
  /** Per pixel, 0..255. */
  power: Uint8Array;
  veins: Uint8Array;
  wrinkles: Uint8Array;
}

export interface MappedBody {
  positions: ArrayLike<number>;
  uvs: ArrayLike<number>;
  indices: ArrayLike<number>;
}

export function drawMarks(body: MappedBody, size: number): SkinMarks {
  const marks = { power: new Uint8Array(size * size), veins: new Uint8Array(size * size), wrinkles: new Uint8Array(size * size) };
  const done = new Uint8Array(size * size);
  const { positions, uvs, indices } = body;
  for (let t = 0; t < indices.length; t += 3) {
    const v = [indices[t], indices[t + 1], indices[t + 2]];
    const [a, b, c] = v.map((i) => [0, 1].map((k) => (uvs[i * 2 + k] - Math.floor(uvs[i * 2 + k])) * size));
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (!area) continue;
    const reach = Math.max(Math.abs(a[0] - b[0]), Math.abs(b[0] - c[0]), Math.abs(a[1] - b[1]), Math.abs(b[1] - c[1]));
    if (reach > size / 2) continue; // wraps around the picture
    const margin = Math.min(0.9, (2 * reach) / Math.abs(area)); // two pixels more, so seams don't show
    for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])) - 2); y <= Math.min(size - 1, Math.max(a[1], b[1], c[1]) + 2); y++) {
      for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])) - 2); x <= Math.min(size - 1, Math.max(a[0], b[0], c[0]) + 2); x++) {
        const wb = ((x + 0.5 - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y + 0.5 - a[1])) / area;
        const wc = ((b[0] - a[0]) * (y + 0.5 - a[1]) - (x + 0.5 - a[0]) * (b[1] - a[1])) / area;
        const inside = wb >= 0 && wc >= 0 && wb + wc <= 1;
        const i = y * size + x;
        if (inside ? done[i] === 2 : done[i] || wb < -margin || wc < -margin || wb + wc > 1 + margin) continue;
        done[i] = inside ? 2 : 1;
        const at = [0, 1, 2].map((k) => positions[v[0] * 3 + k] * (1 - wb - wc) + positions[v[1] * 3 + k] * wb + positions[v[2] * 3 + k] * wc);
        marks.power[i] = 255 * powerAt(at[0], at[1], at[2]);
        marks.veins[i] = 255 * veinAt(at[0], at[1], at[2]);
        marks.wrinkles[i] = 255 * wrinkleAt(at[0], at[1], at[2]);
      }
    }
  }
  return marks;
}

/**
 * A line where random hills cross sea level, equally wide everywhere. (Just asking "is it close
 * to zero?" makes wide puddles where the land is flat, so we divide by how steep it is there.)
 * @param width in meters
 */
function coast(field: (x: number, y: number, z: number) => number, x: number, y: number, z: number, width: number): number {
  const h = field(x, y, z);
  const e = 0.001;
  const steep = Math.hypot(field(x + e, y, z) - h, field(x, y + e, z) - h, field(x, y, z + e) - h) / e;
  return Math.max(0, 1 - Math.abs(h) / (steep * width + 1e-6));
}

/** 1 on a thin line where a value crosses zero, 0 away from it. */
const line = (n: number, width: number) => Math.max(0, 1 - Math.abs(n) / width);
const fade = (v: number, from: number, to: number) => Math.min(1, Math.max(0, (v - from) / (to - from)));

/** Broad, calm lines like circuits, on arms, chest and back. Mirrored left and right. */
export function powerAt(x: number, y: number, z: number): number {
  if (y > 1.56) return 0; // not on the face
  const s = Math.abs(x);
  const where = fade(noise(s * 4 + 9, y * 4, z * 4), -0.5, -0.1) * fade(y, 1.02, 1.12); // from the belt up
  if (where === 0) return 0;
  return Math.min(1, 1.5 * coast((a, b, c) => noise(a * 11 + 3, b * 7.5 + 1, c * 11), s, y, z, 0.0065)) * where;
}

/** Thin and restless, spreading from the eyes and up the neck. */
export function veinAt(x: number, y: number, z: number): number {
  const eyes = z > 0.02 ? Math.exp(-(((Math.abs(x) - 0.034) ** 2 + (y - 1.69) ** 2) / 0.0011)) : 0;
  const neck = fade(1.645 - y, 0, 0.09) * fade(y, 1.3, 1.5);
  const hands = fade(Math.abs(x), 0.45, 0.75) * 0.8;
  const where = Math.min(1, Math.max(eyes, neck, hands));
  if (where < 0.02) return 0;
  const big = coast((a, b, c) => noise(a * 34, b * 26, c * 34), x, y, z, 0.0021);
  const small = coast((a, b, c) => noise(a * 62 + 5, b * 48, c * 62), x, y, z, 0.0012);
  return Math.min(1, 1.5 * Math.max(big, 0.7 * small)) * where;
}

/** Three across the forehead, crow's feet, and the two beside the mouth. */
export function wrinkleAt(x: number, y: number, z: number): number {
  const s = Math.abs(x);
  if (y < 1.59 || z < 0.03) return 0;
  const wave = y + 0.004 * Math.cos(x * 60);
  const forehead = [1.742, 1.753, 1.764].reduce((m, at) => Math.max(m, line(wave - at, 0.0016)), 0) * fade(0.05 - s, 0, 0.015);
  let feet = 0;
  if (s > 0.05 && s < 0.072) for (const slope of [-0.5, 0, 0.5]) feet = Math.max(feet, line(y - 1.699 - (s - 0.046) * slope, 0.0014));
  const curve = 0.019 + (1.657 - y) * 0.42;
  const mouth = y < 1.657 && y > 1.612 ? line(s - curve, 0.0022) : 0;
  const bags = z > 0.05 ? line(y - 1.686 - ((s - 0.033) ** 2) * 9, 0.0016) * fade(0.018 - Math.abs(s - 0.033), 0, 0.006) : 0;
  return Math.max(forehead, feet * 0.8, mouth, bags * 0.8);
}

/** Smooth random hills in space, -1..1. */
export function noise(x: number, y: number, z: number): number {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const [u, v, w] = [ease(x - i), ease(y - j), ease(z - k)];
  const at = (a: number, b: number, c: number) => {
    let h = Math.imul(i + a, 374761393) + Math.imul(j + b, 668265263) + Math.imul(k + c, 2147483647 ^ 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (((h ^ (h >>> 16)) >>> 0) / 4294967295) * 2 - 1;
  };
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v), mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w);
}
