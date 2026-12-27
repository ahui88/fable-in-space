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
import { VertexData, type PBRMaterial } from "../core/babylonModels";
import { LAYER } from "../core/physics";
import { surface, type Kind } from "../look/surface";
import { BRIDGE, EDGE, UPPER } from "./shipPlan";
import { LevelKit, type SignStyle } from "./levelKit";

export type V3 = [number, number, number];
export type Zone = "hold" | "below" | "above" | "bridge";
export const ZONES: Zone[] = ["hold", "below", "above", "bridge"];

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
const PI = Math.PI;

export interface Lamp {
  light: PointLight;
  zone: Zone;
  /** Full strength. */
  power: number;
  name: string;
}

function zoneOf(p: Vector3, slack = 0): Zone {
  if (p.z < EDGE - slack) return "hold";
  if (p.y < UPPER - 0.12) return p.z < 9.4 ? "below" : "bridge";
  return p.z > BRIDGE ? "bridge" : "above";
}

export class ShipKit extends LevelKit {
  readonly lamps: Lamp[] = [];
  /** The furniture's own metal and paint, and how worn they are. */
  readonly wear = { wear: 0.62, dirt: 0.75, shine: 0.1 };
  readonly metal: PBRMaterial;

  constructor(scene: Scene, shadows: ConstructorParameters<typeof LevelKit>[1]) {
    super(scene, shadows, 16, { [C.red]: "carpet", [C.floor]: "metal", "#6b625c": "metal", "#4f4d50": "metal" });
    this.paint = this.metal = surface("ship furniture", scene, { world: true, own: this.wear });
  }

  protected override keep(list: Map<string, Mesh[]>, m: Mesh): void {
    const before = this.group;
    if (!before) {
      const c = m.getBoundingInfo().boundingBox.centerWorld;
      this.group = zoneOf(c, 0.05);
    }
    super.keep(list, m);
    this.group = before;
  }

  /** After finish(): each lamp gets its part of the ship. @returns everything that stands still */
  lightUp(): Mesh[] {
    const parts: Record<Zone, Mesh[]> = { hold: [], below: [], above: [], bridge: [] };
    const all: Mesh[] = [];
    for (const node of this.nodes())
      for (const m of node.getChildMeshes(true) as Mesh[]) {
        const named = ZONES.find((z) => node.name.startsWith(`group ${z}`));
        const c = m.getBoundingInfo().boundingBox.centerWorld;
        parts[named ?? zoneOf(c)].push(m);
        all.push(m);
      }
    for (const l of this.lamps) {
      // An empty list would mean everything.
      if (parts[l.zone].length > 0 && l.name !== "cockpit") l.light.includedOnlyMeshes = parts[l.zone];
      else l.light.setEnabled(false);
    }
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
    this.lamps.push({ light: l, power: strength * 13, name, zone: zoneOf(p) });
  }
  /** A small round light bulb. */
  bulb(size: number, at: V3, color: string) {
    this.add(MeshBuilder.CreateSphere("bulb", { diameter: size, segments: 4 }, this.scene), at, "#ffffff", undefined, this.lampsOf(color));
  }
}
