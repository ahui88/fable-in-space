// ─────────────────────────────────────────────────────────────────────────────
// BLOCKS — packs pictures the way graphics cards like them: every 4 x 4 pixels in 16 bytes.
//
// An ordinary picture takes 64 bytes for that. The card can read packed pictures directly, so
// they stay small in its memory: a quarter, for a difference nobody can see.
//
// The idea is the same for both kinds: in 16 neighboring pixels the colors lie nearly on a line.
// So keep the two ends of that line, and for every pixel how far along it is.
//   bc7   computers. Mode 6: ends with 7 bits and a shared last one, 16 steps in between
//   astc  phones, tablets, Macs. One line, 8 steps, ends in 192 steps
//
// No Babylon and no browser in here: it runs in a worker, and in tests.
// ─────────────────────────────────────────────────────────────────────────────

export type Kind = "bc7" | "astc";

const STEPS16 = [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64];

// What we know about the block at hand
const px = new Float32Array(64);
const lo = new Float32Array(4);
const hi = new Float32Array(4);

/** Fits a line through 16 colors: from `lo` to `hi`. */
function fitLine(): void {
  let [mr, mg, mb, ma] = [0, 0, 0, 0];
  for (let i = 0; i < 64; i += 4) {
    mr += px[i]; mg += px[i + 1]; mb += px[i + 2]; ma += px[i + 3];
  }
  mr /= 16; mg /= 16; mb /= 16; ma /= 16;
  let [rr, rg, rb, ra, gg, gb, ga, bb, ba, aa] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 64; i += 4) {
    const r = px[i] - mr, g = px[i + 1] - mg, b = px[i + 2] - mb, a = px[i + 3] - ma;
    rr += r * r; rg += r * g; rb += r * b; ra += r * a; gg += g * g; gb += g * b; ga += g * a; bb += b * b; ba += b * a; aa += a * a;
  }
  // Which way they spread most
  let x = rr + rg + rb + ra, y = rg + gg + gb + ga, z = rb + gb + bb + ba, w = ra + ga + ba + aa;
  if (Math.abs(x) + Math.abs(y) + Math.abs(z) + Math.abs(w) < 1e-3) { x = rr + 0.01; y = gg + 0.01; z = bb + 0.01; w = aa; }
  for (let k = 0; k < 5; k++) {
    const l = 1 / (Math.max(Math.abs(x), Math.abs(y), Math.abs(z), Math.abs(w)) || 1);
    x *= l; y *= l; z *= l; w *= l;
    const nx = rr * x + rg * y + rb * z + ra * w, ny = rg * x + gg * y + gb * z + ga * w, nz = rb * x + gb * y + bb * z + ba * w, nw = ra * x + ga * y + ba * z + aa * w;
    x = nx; y = ny; z = nz; w = nw;
  }
  const l = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) || 1);
  x *= l; y *= l; z *= l; w *= l;
  let [from, to] = [1e9, -1e9];
  for (let i = 0; i < 64; i += 4) {
    const t = (px[i] - mr) * x + (px[i + 1] - mg) * y + (px[i + 2] - mb) * z + (px[i + 3] - ma) * w;
    if (t < from) from = t;
    if (t > to) to = t;
  }
  lo[0] = mr + x * from; lo[1] = mg + y * from; lo[2] = mb + z * from; lo[3] = ma + w * from;
  hi[0] = mr + x * to; hi[1] = mg + y * to; hi[2] = mb + z * to; hi[3] = ma + w * to;
}

const share = new Float32Array(16);
/** Given how far along everybody is, the best two ends. */
function betterEnds(): void {
  let [a, b, c] = [0, 0, 0];
  for (let i = 0; i < 16; i++) {
    const t = share[i];
    a += (1 - t) * (1 - t); b += t * (1 - t); c += t * t;
  }
  const d = a * c - b * b;
  if (Math.abs(d) < 1e-4) return;
  for (let k = 0; k < 4; k++) {
    let [p, q] = [0, 0];
    for (let i = 0; i < 16; i++) {
      p += (1 - share[i]) * px[i * 4 + k];
      q += share[i] * px[i * 4 + k];
    }
    lo[k] = (p * c - q * b) / d;
    hi[k] = (q * a - p * b) / d;
  }
}

const index = new Uint8Array(16);
const e0 = new Uint8Array(4);
const e1 = new Uint8Array(4);
/** The nearest step for each pixel, between the ends as they are kept. Returns how far off it all is. */
function pickSteps(count: number): number {
  const d0 = e1[0] - e0[0], d1 = e1[1] - e0[1], d2 = e1[2] - e0[2], d3 = e1[3] - e0[3];
  const l = d0 * d0 + d1 * d1 + d2 * d2 + d3 * d3;
  const k = l > 0 ? (count - 1) / l : 0;
  let off = 0;
  for (let i = 0; i < 16; i++) {
    const r = px[i * 4] - e0[0], g = px[i * 4 + 1] - e0[1], b = px[i * 4 + 2] - e0[2], a = px[i * 4 + 3] - e0[3];
    let s = Math.round((r * d0 + g * d1 + b * d2 + a * d3) * k);
    if (s < 0) s = 0;
    else if (s >= count) s = count - 1;
    index[i] = s;
    const t = count === 16 ? STEPS16[s] / 64 : s / (count - 1);
    share[i] = t;
    const x = r - d0 * t, y = g - d1 * t, z = b - d2 * t, w = a - d3 * t;
    off += x * x + y * y + z * z + w * w;
  }
  return off;
}

// ── Writing bits, the lowest first ───────────────────────────────────────────
const word = new Uint32Array(4);
let at = 0;
function put(value: number, bits: number): void {
  const [w, s] = [at >>> 5, at & 31];
  word[w] |= value << s;
  if (s + bits > 32) word[w + 1] |= value >>> (32 - s);
  at += bits;
}

// ── BC7, mode 6 ──────────────────────────────────────────────────────────────
const q0 = new Uint8Array(4);
const q1 = new Uint8Array(4);
/** Seven bits each, and one last bit that all four share: the better one. */
function keepEnd(end: Float32Array, q: Uint8Array, e: Uint8Array, solid: boolean): number {
  let [best, least] = [1, Infinity];
  for (let p = solid ? 1 : 0; p < 2; p++) {
    let off = 0;
    for (let k = 0; k < 4; k++) {
      const v = Math.max(0, Math.min(127, Math.round((end[k] - p) / 2))) * 2 + p;
      off += (v - end[k]) * (v - end[k]);
    }
    if (off < least) [best, least] = [p, off];
  }
  for (let k = 0; k < 4; k++) {
    q[k] = Math.max(0, Math.min(127, Math.round((end[k] - best) / 2)));
    e[k] = q[k] * 2 + best;
  }
  return best;
}
const kept = { q0: new Uint8Array(4), q1: new Uint8Array(4), index: new Uint8Array(16), p0: 0, p1: 0 };
function bc7(solid: boolean): void {
  fitLine();
  let least = Infinity;
  for (let round = 0; round < 2; round++) {
    const [p0, p1] = [keepEnd(lo, q0, e0, solid), keepEnd(hi, q1, e1, solid)];
    const off = pickSteps(16);
    if (off < least) {
      least = off;
      kept.q0.set(q0); kept.q1.set(q1); kept.index.set(index);
      kept.p0 = p0; kept.p1 = p1;
    }
    if (off < 2) break;
    if (round === 0) betterEnds();
  }
  let { q0: a, q1: b, p0, p1 } = kept;
  const ix = kept.index;
  if (ix[0] > 7) {
    // The first pixel's highest bit isn't kept: it has to be 0
    [a, b, p0, p1] = [b, a, p1, p0];
    for (let i = 0; i < 16; i++) ix[i] = 15 - ix[i];
  }
  put(64, 7);
  for (let k = 0; k < 4; k++) {
    put(a[k], 7);
    put(b[k], 7);
  }
  put(p0, 1);
  put(p1, 1);
  put(ix[0], 3);
  for (let i = 1; i < 16; i++) put(ix[i], 4);
}

// ── ASTC, 4 x 4 ──────────────────────────────────────────────────────────────
// Ends are kept in 192 steps: six bits and a "trit" (0, 1 or 2). Five trits share eight bits.
/** What the five trits are for each of those eight-bit numbers, as the standard has it. */
function trits(T: number): number[] {
  let C: number, t4: number, t3: number;
  if (((T >> 2) & 7) === 7) {
    C = (((T >> 5) & 7) << 2) | (T & 3);
    t4 = t3 = 2;
  } else {
    C = T & 31;
    if (((T >> 5) & 3) === 3) [t4, t3] = [2, (T >> 7) & 1];
    else [t4, t3] = [(T >> 7) & 1, (T >> 5) & 3];
  }
  let t2: number, t1: number, t0: number;
  if ((C & 3) === 3) [t2, t1, t0] = [2, (C >> 4) & 1, (((C >> 3) & 1) << 1) | ((C >> 2) & 1 & ~((C >> 3) & 1))];
  else if (((C >> 2) & 3) === 3) [t2, t1, t0] = [2, 2, C & 3];
  else [t2, t1, t0] = [(C >> 4) & 1, (C >> 2) & 3, (((C >> 1) & 1) << 1) | (C & 1 & ~((C >> 1) & 1))];
  return [t0, t1, t2, t3, t4];
}
/** The other way around: which number stands for these five. The smallest, so that a short group fits, too. */
const TRITS = new Uint8Array(243);
for (let T = 255; T >= 0; T--) {
  const t = trits(T);
  if (t.every((v) => v < 3)) TRITS[t[0] + 3 * t[1] + 9 * t[2] + 27 * t[3] + 81 * t[4]] = T;
}
/** What a kept end means, 0..255. */
export function end192(v: number): number {
  const [bits, D] = [v & 63, v >> 6];
  const [a, b, c, d, e, f] = [0, 1, 2, 3, 4, 5].map((i) => (bits >> i) & 1);
  const A = a ? 511 : 0;
  const B = (f << 8) | (e << 7) | (d << 6) | (c << 5) | (b << 4) | f;
  const t = (D * 5 + B) ^ A;
  return (A & 0x80) | (t >> 2);
}
const NEAREST = new Uint8Array(256);
const MEANS = new Uint8Array(192);
for (let v = 0; v < 192; v++) MEANS[v] = end192(v);
for (let x = 0; x < 256; x++) {
  let least = 999;
  for (let v = 0; v < 192; v++) if (Math.abs(MEANS[v] - x) < least) [least, NEAREST[x]] = [Math.abs(MEANS[v] - x), v];
}
const ends = new Uint8Array(8);
const keptEnds = new Uint8Array(8);
function keepIn192(end: Float32Array, odd: number, e: Uint8Array): void {
  for (let k = 0; k < 4; k++) {
    const v = NEAREST[Math.max(0, Math.min(255, Math.round(end[k])))];
    ends[k * 2 + odd] = v;
    e[k] = MEANS[v];
  }
}
function astc(): void {
  fitLine();
  let least = Infinity;
  let sums = 0;
  for (let round = 0; round < 2; round++) {
    keepIn192(lo, 0, e0);
    keepIn192(hi, 1, e1);
    const off = pickSteps(8);
    if (off < least) {
      least = off;
      keptEnds.set(ends);
      kept.index.set(index);
      sums = e1[0] + e1[1] + e1[2] - e0[0] - e0[1] - e0[2];
    }
    if (off < 2) break;
    if (round === 0) betterEnds();
  }
  const ix = kept.index;
  if (sums < 0) {
    // The second end has to be the brighter one, or it means something else
    for (let k = 0; k < 8; k += 2) [keptEnds[k], keptEnds[k + 1]] = [keptEnds[k + 1], keptEnds[k]];
    for (let i = 0; i < 16; i++) ix[i] = 7 - ix[i];
  }
  put(0x53, 11); // 4 x 4 steps, eight of them
  put(0, 2); // one line
  put(12, 4); // red, green, blue and alpha, both ends as they are
  for (let g = 0; g < 8; g += 5) {
    const n = Math.min(5, 8 - g);
    let sum = 0;
    for (let i = n - 1; i >= 0; i--) sum = sum * 3 + (keptEnds[g + i] >> 6);
    const T = TRITS[sum];
    const parts = [[0, 2], [2, 2], [4, 1], [5, 2], [7, 1]];
    for (let i = 0; i < n; i++) {
      put(keptEnds[g + i] & 63, 6);
      put((T >> parts[i][0]) & ((1 << parts[i][1]) - 1), parts[i][1]);
    }
  }
  // The steps stand at the far end, back to front
  for (let i = 0; i < 16; i++) for (let b = 0; b < 3; b++) if ((ix[i] >> b) & 1) {
    const p = 127 - (i * 3 + b);
    word[p >>> 5] |= 1 << (p & 31);
  }
}

/** Packs one picture. Its sides may be anything: the edge is repeated to fill the last blocks. */
export function pack(kind: Kind, from: Uint8Array | Uint8ClampedArray, wide: number, high: number): Uint8Array {
  const [bw, bh] = [Math.max(1, (wide + 3) >> 2), Math.max(1, (high + 3) >> 2)];
  const out = new Uint32Array(bw * bh * 4);
  for (let by = 0, o = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++, o += 4) {
    let solid = true;
    for (let y = 0, p = 0; y < 4; y++) {
      const row = Math.min(high - 1, by * 4 + y) * wide;
      for (let x = 0; x < 4; x++, p += 4) {
        const i = (row + Math.min(wide - 1, bx * 4 + x)) * 4;
        px[p] = from[i]; px[p + 1] = from[i + 1]; px[p + 2] = from[i + 2]; px[p + 3] = from[i + 3];
        if (from[i + 3] !== 255) solid = false;
      }
    }
    word[0] = word[1] = word[2] = word[3] = at = 0;
    if (kind === "bc7") bc7(solid);
    else astc();
    out[o] = word[0]; out[o + 1] = word[1]; out[o + 2] = word[2]; out[o + 3] = word[3];
  }
  return new Uint8Array(out.buffer);
}

/** Half as wide and high: the average of every four pixels. */
export function half(from: Uint8Array | Uint8ClampedArray, wide: number, high: number): Uint8Array {
  const [w, h] = [Math.max(1, wide >> 1), Math.max(1, high >> 1)];
  const out = new Uint8Array(w * h * 4);
  for (let y = 0, o = 0; y < h; y++) {
    const [a, b] = [Math.min(high - 1, y * 2) * wide, Math.min(high - 1, y * 2 + 1) * wide];
    for (let x = 0; x < w; x++) {
      const [l, r] = [Math.min(wide - 1, x * 2), Math.min(wide - 1, x * 2 + 1)];
      const [p, q, s, t] = [(a + l) * 4, (a + r) * 4, (b + l) * 4, (b + r) * 4];
      for (let k = 0; k < 4; k++) out[o++] = (from[p + k] + from[q + k] + from[s + k] + from[t + k] + 2) >> 2;
    }
  }
  return out;
}

/** The picture, and all its smaller versions for far away. */
export function packAll(kind: Kind, from: Uint8Array | Uint8ClampedArray, wide: number, high: number): Uint8Array[] {
  const out = [pack(kind, from, wide, high)];
  for (let [p, w, h] = [from, wide, high]; w > 1 || h > 1;) {
    p = half(p, w, h);
    [w, h] = [Math.max(1, w >> 1), Math.max(1, h >> 1)];
    out.push(pack(kind, p, w, h));
  }
  return out;
}
