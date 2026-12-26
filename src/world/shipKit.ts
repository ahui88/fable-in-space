// ─────────────────────────────────────────────────────────────────────────────
// SHIP KIT — what the inside of the ship is made of: rounded shapes, hull plates, lamps.
//
// Builds on the level kit, with three additions:
//   1. Everything goes by itself into the part of the ship it stands in: the hold, home
//      (below the balcony) or upstairs. A lamp lights only its own part, so the light
//      doesn't shine through floors and no wall has to count more than four lamps.
//   2. Low things (rails, tables, crates) stop your feet but not the camera.
//   3. Some things can move: they stay a mesh of their own, with a point to swing around.
// ─────────────────────────────────────────────────────────────────────────────

import { Color3, Matrix, Mesh, MeshBuilder, PointLight, TransformNode, Vector3, type Scene } from "../core/babylon";
import { VertexData } from "../core/babylonModels";
import { LAYER } from "../core/physics";
import type { Kind } from "../look/surface";
import { LevelKit, type SignStyle } from "./levelKit";

export type V3 = [number, number, number];
export type Zone = "hold" | "below" | "above";
export const ZONES: Zone[] = ["hold", "below", "above"];
/** The upper floor's height, and where the balcony begins. */
export const UPPER = 3.1;
export const EDGE = 0.5;

/** The ship's own colors, the same as outside. */
export const C = {
  cream: "#d9ccb0",
  light: "#e9dfc8",
  orange: "#d9692b",
  teal: "#3f7f7a",
  tealL: "#4f938d",
  mustard: "#c99a3c",
  rust: "#a8452f",
  trim: "#4a3b33",
  dark: "#2f3038",
  steel: "#8d9aa0",
  wood: "#8a5a38",
  woodL: "#a87447",
  red: "#8c3f3a",
  green: "#5f7a4a",
  floor: "#5b5450",
  brass: "#b98a3a",
  plum: "#6a4a6a",
};
export const NOTE: SignStyle = { ink: "#4a2a1e", paper: "#f0dfb4" };
export const WARN: SignStyle = { ink: "#2a1608", paper: "#ffb13d" };
export const SCREEN: SignStyle = { ink: "#8dffcf", paper: "#0c2a26", neon: true };
const PI = Math.PI;

export interface Lamp {
  light: PointLight;
  zone: Zone;
  /** Full strength. */
  power: number;
  name: string;
}

export class ShipKit extends LevelKit {
  readonly lamps: Lamp[] = [];
  private isShell = false;

  constructor(scene: Scene, shadows: ConstructorParameters<typeof LevelKit>[1]) {
    super(scene, shadows, 16, { [C.red]: "carpet", [C.floor]: "metal", "#6b625c": "metal", "#4f4d50": "metal" });
  }

  /** Walls and ceiling: light from above passes through them, so the furniture still throws a shadow. */
  shell(work: () => void): void {
    this.isShell = true;
    work();
    this.isShell = false;
  }

  protected override keep(list: Map<string, Mesh[]>, m: Mesh): void {
    const before = this.group;
    if (!before) {
      const c = m.getBoundingInfo().boundingBox.centerWorld;
      const zone: Zone = c.z < EDGE - 0.05 ? "hold" : c.y < UPPER - 0.12 ? "below" : "above";
      this.group = this.isShell ? `${zone} shell` : zone;
    }
    super.keep(list, m);
    this.group = before;
  }

  /** After finish(): each lamp gets its part of the ship. @returns everything that stands still */
  lightUp(): Mesh[] {
    const parts: Record<Zone, Mesh[]> = { hold: [], below: [], above: [] };
    const all: Mesh[] = [];
    for (const node of this.nodes())
      for (const m of node.getChildMeshes(true) as Mesh[]) {
        const named = ZONES.find((z) => node.name.startsWith(`group ${z}`));
        const c = m.getBoundingInfo().boundingBox.centerWorld;
        parts[named ?? (c.z < EDGE ? "hold" : c.y < UPPER - 0.1 ? "below" : "above")].push(m);
        all.push(m);
        if (node.name.endsWith("shell")) this.shadows.removeShadowCaster(m);
      }
    for (const l of this.lamps) l.light.includedOnlyMeshes = parts[l.zone];
    return all;
  }

  /** Built as a thing of its own that can turn around a point. */
  moving(name: string, pivot: V3, work: () => void): void {
    this.only(name, work);
    this.pivots.set(name, Vector3.TransformCoordinates(new Vector3(...pivot), this.frame));
  }
  private pivots = new Map<string, Vector3>();
  /** After finish(). */
  mover(name: string): TransformNode {
    const n = this.node(name);
    const pivot = this.pivots.get(name);
    if (pivot) n.setPivotPoint(pivot);
    for (const m of n.getChildMeshes(true)) m.unfreezeWorldMatrix();
    return n;
  }

  /** Stops feet, not the camera. */
  low(size: V3, at: V3, turn?: V3): void {
    const m = this.solid(size, at, turn);
    if (m.physicsBody?.shape) m.physicsBody.shape.filterMembershipMask = LAYER.person;
  }

  raw(m: Mesh, at: V3, color: string, turn?: V3, kind?: Kind) {
    this.add(m, at, color, turn, this.painted, () => 1, kind ?? this.kindFor(color));
  }
  /** Really round edges. */
  r(size: V3, at: V3, color: string, round = 0.08, turn?: V3, kind?: Kind) {
    const half = size.map((s) => s / 2),
      r = Math.min(round, ...half.map((h) => h * 0.98));
    const A = r > 0.055 ? [-1, -0.404, 0, 0, 0.404, 1] : [-1, 0, 0, 1],
      S = A.map((_, i) => (i < A.length / 2 ? -1 : 1)),
      n0 = A.length;
    const p: number[] = [],
      n: number[] = [],
      ix: number[] = [];
    for (const ax of [0, 1, 2])
      for (const s of [-1, 1]) {
        const b = p.length / 3,
          u = (ax + 1) % 3,
          v = (ax + 2) % 3;
        for (let i = 0; i < n0; i++)
          for (let j = 0; j < n0; j++) {
            const d = [0, 0, 0];
            d[ax] = s;
            d[u] = A[i];
            d[v] = A[j];
            const l = Math.hypot(...d),
              sg = [0, 0, 0];
            sg[ax] = s;
            sg[u] = S[i];
            sg[v] = S[j];
            for (let k = 0; k < 3; k++) {
              p.push(sg[k] * (half[k] - r) + (r * d[k]) / l);
              n.push(d[k] / l);
            }
          }
        for (let i = 0; i < n0 - 1; i++)
          for (let j = 0; j < n0 - 1; j++) {
            const q = b + i * n0 + j,
              e = q + n0;
            ix.push(...(s > 0 ? [q, e + 1, e, q, q + 1, e + 1] : [q, e, e + 1, q, e + 1, q + 1]));
          }
      }
    this.raw(this.mesh(p, n, ix), at, color, turn, kind);
  }
  private mesh(p: number[], n: number[], ix: number[]): Mesh {
    const m = new Mesh("x", this.scene),
      d = new VertexData();
    [d.positions, d.normals, d.indices, d.uvs] = [p, n, ix, new Array((p.length / 3) * 2).fill(0)];
    d.applyToMesh(m);
    return m;
  }
  /** A cloth pulled over a grid of points. Both sides show. */
  sheet(g: V3[][], color: string, kind?: Kind, smooth = true) {
    const p: number[] = [],
      ix: number[] = [];
    if (smooth) {
      const w = g[0].length;
      g.forEach((r) => r.forEach((q) => p.push(...q)));
      for (let i = 0; i < g.length - 1; i++)
        for (let j = 0; j < w - 1; j++) {
          const a = i * w + j;
          ix.push(a, a + 1, a + w + 1, a, a + w + 1, a + w);
        }
    } else
      for (let i = 0; i < g.length - 1; i++)
        for (let j = 0; j < g[0].length - 1; j++) {
          const a = p.length / 3;
          p.push(...g[i][j], ...g[i][j + 1], ...g[i + 1][j + 1], ...g[i + 1][j]);
          ix.push(a, a + 1, a + 2, a, a + 2, a + 3);
        }
    const n: number[] = [];
    VertexData.ComputeNormals(p, ix, n);
    const c = p.length / 3;
    this.raw(this.mesh([...p, ...p], [...n, ...n.map((x) => -x)], [...ix, ...ix.map((_, i) => ix[i - (i % 3) + (2 - (i % 3))] + c)]), [0, 0, 0], color, undefined, kind);
  }
  /** Turned on a lathe. Pairs of radius and height; from angle a0 to a1. */
  turn(prof: [number, number][], at: V3, color: string, o: { a0?: number; a1?: number; n?: number; turn?: V3; kind?: Kind; soft?: boolean } = {}) {
    const a0 = o.a0 ?? 0,
      a1 = o.a1 ?? 2 * PI,
      n = o.n ?? 24;
    // every edge sharp unless soft: doubled points
    const pts = o.soft ? [prof] : prof.slice(1).map((q, i) => [prof[i], q]);
    this.at(...at, 0, () => {
      for (const seg of pts) {
        const rows = seg.map(([r, y]) =>
          Array.from({ length: n + 1 }, (_, i) => {
            const a = a0 + ((a1 - a0) * i) / n;
            return [Math.sin(a) * r, y, Math.cos(a) * r] as V3;
          }),
        );
        if (o.turn) {
          this.tilt(o.turn, () => this.sheet(rows, color, o.kind));
        } else this.sheet(rows, color, o.kind);
      }
    });
  }
  private tilt(t: V3, work: () => void) {
    const before = this.frame;
    this.frame = Matrix.RotationYawPitchRoll(t[1], t[0], t[2]).multiply(before);
    work();
    this.frame = before;
  }
  hose(path: V3[], radius: number, color: string, kind?: Kind, sides = 8) {
    this.raw(MeshBuilder.CreateTube("t", { path: path.map((q) => new Vector3(...q)), radius, tessellation: sides, cap: 3 }, this.scene), [0, 0, 0], color, undefined, kind);
  }
  /** A lamp that lights its own part of the ship. */
  lamp(at: V3, color: string, strength: number, range = 9, name = "") {
    const p = Vector3.TransformCoordinates(new Vector3(...at), this.frame),
      l = new PointLight("ship lamp", p, this.scene);
    l.diffuse = Color3.FromHexString(color);
    l.specular = l.diffuse.scale(0.4);
    l.range = range;
    l.radius = 0.15;
    this.lamps.push({ light: l, power: strength * 13, name, zone: p.z < EDGE ? "hold" : p.y < UPPER ? "below" : "above" });
  }
  /** A small round light bulb. */
  bulb(size: number, at: V3, color: string) {
    this.add(MeshBuilder.CreateSphere("bulb", { diameter: size, segments: 4 }, this.scene), at, "#ffffff", undefined, this.lampsOf(color));
  }
}

/** Points around a rounded rectangle, evenly by angle, so two of them can be joined. */
export function rim(w: number, h: number, r: number, cy: number, z: number, n = 64): V3[] {
  const out: V3[] = [];
  const W = w / 2,
    H = h / 2;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 * PI,
      d = [Math.sin(a), Math.cos(a)];
    let lo = 0,
      hi = 20;
    for (let k = 0; k < 30; k++) {
      const m = (lo + hi) / 2,
        x = Math.abs(d[0] * m),
        y = Math.abs(d[1] * m);
      const qx = x - (W - r),
        qy = y - (H - r);
      const inside = qx > 0 && qy > 0 ? Math.hypot(qx, qy) < r : x < W && y < H;
      inside ? (lo = m) : (hi = m);
    }
    out.push([d[0] * lo, cy + d[1] * lo, z]);
  }
  return out;
}
/** A wall across the ship with a rounded doorway. */
export function bulkhead(k: ShipKit, z: number, W: number, H: number, R: number, hw: number, hh: number, color: string, hy = hh / 2, frame = C.orange, y0 = 0, hr = 0.55, low = C.teal) {
  // centre angles on the hole so rims match
  const outer = (zz: number) => {
    const hole = rim(hw, hh, hr, 0, zz);
    return hole.map(([x, y]) => {
      const a = Math.atan2(x, y),
        d = [Math.sin(a), Math.cos(a)];
      let lo = 0,
        hi = 30;
      for (let i = 0; i < 30; i++) {
        const m = (lo + hi) / 2,
          X = Math.abs(d[0] * m),
          Y = d[1] * m + hy;
        const qx = X - (W - R),
          qy = Y - (H - R);
        const inn = Y > 0 && (qx > 0 && qy > 0 ? Math.hypot(qx, qy) < R : X < W && Y < H);
        inn ? (lo = m) : (hi = m);
      }
      return [d[0] * lo, d[1] * lo + hy + y0, zz] as V3;
    });
  };
  const inn = (zz: number, g = 0) => rim(hw + g, hh + g, hr + g / 2, hy + y0, zz);
  for (const s of [-1, 1]) {
    k.sheet([outer(z + s * 0.14), inn(z + s * 0.14, 0.3)], color, "paint", false);
    k.sheet([inn(z + s * 0.14, 0.3), inn(z + s * 0.2, 0.26), inn(z + s * 0.2, 0.02)], frame, "paint", false);
  }
  k.sheet([inn(z - 0.2, 0.02), inn(z + 0.2, 0.02)], C.dark, "metal");
  // The lower half in color, like the rest of the ship
  const x0 = hw / 2 + 0.34,
    x1 = W - 0.04;
  if (x1 - x0 > 0.5 && hy - hh / 2 < 0.2)
    for (const sd of [-1, 1])
      for (const s of [-1, 1]) {
        k.r([x1 - x0, 1.0, 0.06], [(sd * (x0 + x1)) / 2, y0 + 0.5, z + s * 0.17], low, 0.04, undefined, "paint");
        k.r([x1 - x0, 0.16, 0.09], [(sd * (x0 + x1)) / 2, y0 + 1.08, z + s * 0.17], C.orange, 0.03, undefined, "paint");
      }
  // Bolts
  const b = inn(z, 0.62);
  for (let i = 0; i < 64; i += 4) if (b[i][1] > y0 + 0.1) for (const s of [-1, 1]) k.ball([0.07, 0.07, 0.05], [b[i][0], b[i][1], z + s * 0.14], C.trim);
}

/** The shell: plates over ribs. Half width W, height H, corner radius R. */
export function hull(
  k: ShipKit,
  z0: number,
  z1: number,
  W: number,
  H: number,
  R: number,
  o: { y0?: number; sky?: [number, number]; seed?: number; lower?: string; upper?: string; stripe?: string; rib?: number } = {},
) {
  const y0 = o.y0 ?? 0,
    step = o.rib ?? 1.5,
    n = Math.round((z1 - z0) / step),
    dz = (z1 - z0) / n;
  let s = (o.seed ?? 3) * 7919;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const arc = (a: number, r = R): [number, number] => [W - R + Math.sin(a) * r, H - R + Math.cos(a) * r];
  const pts: [number, number][] = [[W, 0], [W, 1.0], [W, 1.18], [W, H - R], arc(PI / 3), arc(PI / 6), arc(0), [0, H]];
  for (let i = 0; i < n; i++) {
    const zc = z0 + (i + 0.5) * dz;
    for (const side of [-1, 1])
      for (let j = 0; j < pts.length - 1; j++) {
        const [a, b] = [pts[j], pts[j + 1]],
          L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 0.02) continue;
        const mx = (a[0] + b[0]) / 2,
          my = (a[1] + b[1]) / 2,
          ang = Math.atan2(b[0] - a[0], b[1] - a[1]);
        if (j === 6 && o.sky && zc > o.sky[0] && zc < o.sky[1]) continue;
        // A dark skin behind the plates, or stars would show between them
        k.box([0.04, L + 0.06, dz + 0.02], [side * (mx + ((b[1] - a[1]) / L) * 0.08), y0 + my - ((b[0] - a[0]) / L) * 0.08, zc], C.dark, [0, 0, -side * ang]);
        const base = j === 0 ? (o.lower ?? C.teal) : j === 1 ? (o.stripe ?? C.orange) : j >= 4 ? C.light : (o.upper ?? C.cream);
        const odd = rnd() < 0.13 && j !== 1 ? [C.steel, C.mustard, C.rust, "#b9ab8d"][Math.floor(rnd() * 4)] : base;
        k.box([j === 1 ? 0.13 : 0.1, L - 0.015, dz - 0.03], [side * mx, y0 + my, zc], j === 6 ? base : odd, [0, 0, -side * ang]);
      }
  }
  for (let i = 0; i <= n; i++)
    if (i % 2 === 0) {
      const z = z0 + i * dz,
        w = W - 0.08,
        path: V3[] = [
          [-w, y0, z],
          [-w, y0 + H - R, z],
        ];
      for (let q = 1; q <= 8; q++) {
        const a = PI / 2 - (q / 8) * (PI / 2);
        path.push([-(W - R + Math.sin(a) * (R - 0.08)), y0 + H - R + Math.cos(a) * (R - 0.08), z]);
      }
      const all = [...path, ...path.map(([x, y, zz]) => [-x, y, zz] as V3).reverse()];
      k.hose(all, 0.1, C.trim, "metal", 8);
    }
}
export function deck(k: ShipKit, z0: number, z1: number, W: number, y = 0, color = C.floor, grate = false) {
  k.box([2 * W, 0.03, z1 - z0], [0, y - 0.1, (z0 + z1) / 2], C.dark); // or you would see through the gaps
  const n = Math.round((z1 - z0) / 1.5),
    dz = (z1 - z0) / n,
    m = Math.max(2, Math.round((2 * W) / 1.7)),
    dx = (2 * W) / m;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) k.box([dx - 0.02, 0.1, dz - 0.02], [-W + (j + 0.5) * dx, y - 0.05, z0 + (i + 0.5) * dz], (i * 3 + j) % 7 === 0 ? "#6b625c" : color);
  if (grate) for (let z = z0; z < z1; z += 0.22) k.box([1.2, 0.03, 0.05], [0, y + 0.012, z], C.dark);
  k.solid([2 * W + 2, 1, z1 - z0 + 0.4], [0, y - 0.5, (z0 + z1) / 2]);
}
export function pipes(k: ShipKit, z0: number, z1: number, W: number, y: number) {
  for (const [x, dy, c, r] of [
    [-W + 0.22, 0, C.rust, 0.07],
    [-W + 0.24, -0.2, C.teal, 0.055],
    [W - 0.22, 0, C.brass, 0.07],
  ] as const) {
    k.hose(
      [
        [x, y + dy, z0],
        [x, y + dy, z1],
      ],
      r,
      c,
      "metal",
    );
    for (let z = z0 + 1.2; z < z1; z += 3)
      k.turn(
        [
          [r + 0.04, -0.07],
          [r + 0.04, 0.07],
        ],
        [x, y + dy, z],
        C.trim,
        { turn: [PI / 2, 0, 0], n: 10 },
      );
  }
}
