// ─────────────────────────────────────────────────────────────────────────────
// LEVEL KIT — the building blocks levels are made of.
//
// Three tricks that keep a town cheap to draw:
//   1. What you see and what you bump into are separate. Collision is a few plain boxes.
//   2. Everything that never moves and shares a material is glued into one mesh.
//      The graphics card likes one big mesh far better than three hundred small ones.
//   3. All signs share one big picture, so all signs together are one mesh too.
// ─────────────────────────────────────────────────────────────────────────────

import {
  Color3, type DynamicTexture, Matrix, GlowLayer, Mesh, MeshBuilder, PhysicsAggregate, PhysicsShapeType, Quaternion, StandardMaterial, TransformNode, Vector3,
  type PhysicsBody, type Texture, type Scene, type ShadowGenerator,
} from "../core/babylon";
import { PaintedTexture } from "../look/painted";
import { VertexBuffer, VertexData, type PBRMaterial } from "../core/babylonModels";
import { LAYER } from "../core/physics";
import { softBox } from "../look/shapes";
import { kindNumber, kindOf, sharedSurface, type Kind } from "../look/surface";

export interface Level {
  spawnPoint: Vector3;
  shadows: ShadowGenerator;
  glow: GlowLayer;
  /** Loose objects that blades, bolts and Gravity Wells can move. */
  crates: PhysicsBody[];
  /** Enemies find their way in a square this far around the middle (or around navCenter). */
  halfSize: number;
  navCenter?: Vector3;
  /** Where waves of enemies appear. */
  enemySpawns: Vector3[];
  /** Null: no training dummy here. */
  dummySpot: Vector3 | null;
  /** Called every frame, for what moves by itself. */
  update?: (seconds: number, hero: Vector3) => void;
}

export interface SignStyle {
  ink: string;
  paper: string;
  /** Glows in the dark. */
  neon?: boolean;
}

const ATLAS = 2048;
const ROW = 128;

type Three = [number, number, number];

export class LevelKit {
  /** Local coordinates for what comes next: set it to a building's place and turn. */
  protected frame = Matrix.Identity();
  protected group = "";
  protected painted = new Map<string, Mesh[]>();
  /** By color, because the glow around a lamp needs a material of that color. */
  private lit = new Map<string, Map<string, Mesh[]>>();
  private signs = new Map<string, Mesh[]>();
  private groups = new Map<string, TransformNode>();
  private solids = new Map<string, PhysicsAggregate[]>();
  private atlas: DynamicTexture;
  /** Signs go into the picture side by side, like books on shelves. */
  private shelf = { x: 0, y: 0 };
  private gallery: { x: number; y: number } | null = null;
  protected paint: PBRMaterial;
  private signMat: StandardMaterial;

  /**
   * @param rows shelves for signs: more words need a bigger picture
   * @param kinds what this place's colors are made of, where a guess from the color would be wrong
   */
  constructor(readonly scene: Scene, protected readonly shadows: ShadowGenerator, private readonly rows = 16, private readonly kinds: Readonly<Record<string, Kind>> = {}) {
    this.paint = sharedSurface(scene, "world");
    this.atlas = new PaintedTexture("signs", { width: ATLAS, height: rows * ROW }, scene, true);
    this.atlas.anisotropicFilteringLevel = 8;
    this.signMat = new StandardMaterial("signs", scene);
    this.signMat.diffuseTexture = this.atlas;
    this.signMat.specularColor = Color3.Black();
    this.signMat.emissiveTexture = this.atlas;
    this.signMat.emissiveColor = new Color3(0.35, 0.35, 0.35);
  }

  /** Everything built inside `work` is placed relative to this spot. */
  at(x: number, y: number, z: number, yaw: number, work: () => void): void {
    const before = this.frame;
    this.frame = Matrix.RotationYawPitchRoll(yaw, 0, 0).multiply(Matrix.Translation(x, y, z)).multiply(before);
    work();
    this.frame = before;
  }

  /** Everything built inside `work` can be shown and hidden together, with show(). */
  only(group: string, work: () => void): void {
    const before = this.group;
    this.group = group;
    work();
    this.group = before;
  }

  box(size: Three, at: Three, color: string, turn?: Three): void {
    const kind = this.kindFor(color);
    const stands = kind === "wood" && size[1] > 2.2 * Math.max(Math.min(size[0], size[2]), 0.01) && Math.max(size[0], size[2]) < 0.9;
    this.add(softBox("b", ...size, this.scene), at, color, turn, undefined, undefined, stands ? "post" : kind);
  }

  /** Everything built inside `work` is made of this, whatever its color. */
  of(kind: Kind, work: () => void): void {
    const before = this.material;
    this.material = kind;
    work();
    this.material = before;
  }
  private material: Kind | null = null;
  protected kindFor(color: string): Kind {
    return this.material ?? this.kinds[color] ?? kindOf(color);
  }

  /** @param size width at the bottom, height, width at the top */
  tube(size: Three, at: Three, color: string, turn?: Three, sides = 18): void {
    this.add(MeshBuilder.CreateCylinder("c", { diameterBottom: size[0], height: size[1], diameterTop: size[2], tessellation: sides }, this.scene), at, color, turn);
  }

  ball(size: Three, at: Three, color: string): void {
    this.add(MeshBuilder.CreateSphere("s", { diameterX: size[0], diameterY: size[1], diameterZ: size[2], segments: 10 }, this.scene), at, color);
  }

  ring(size: number, thickness: number, at: Three, color: string, turn?: Three): void {
    this.add(MeshBuilder.CreateTorus("r", { diameter: size, thickness, tessellation: 24 }, this.scene), at, color, turn);
  }

  /** A box that shines. */
  light(size: Three, at: Three, color: string, turn?: Three): void {
    this.add(MeshBuilder.CreateBox("l", { width: size[0], height: size[1], depth: size[2] }, this.scene), at, "#ffffff", turn, this.lampsOf(color));
  }

  /** Where shining things of this color are kept. */
  protected lampsOf(color: string): Map<string, Mesh[]> {
    return this.lit.get(color) ?? (this.lit.set(color, new Map()).get(color) as Map<string, Mesh[]>);
  }

  protected nodes(): Iterable<TransformNode> {
    return this.groups.values();
  }

  /** A natural-looking rock: lumps, ledges and cracks. Every seed gives another one. */
  rock(size: Three, at: Three, color: string, seed: number): void {
    this.add(rockMesh(this.scene, size, seed), at, color, undefined, this.painted, (_x, y) => 0.82 + 0.3 * (y / size[1] + 0.5), "rock");
  }

  /** A board with words on it, facing -z (toward someone looking along +z). */
  sign(words: string, width: number, height: number, at: Three, style: SignStyle, turn?: Three): void {
    const ctx = this.atlas.getContext() as CanvasRenderingContext2D;
    const lines = words.split("\n");
    const h = ROW;
    const w = Math.min(ATLAS, Math.round((h * width) / height));
    if (this.shelf.x + w > ATLAS) this.shelf = { x: 0, y: this.shelf.y + ROW };
    const { x, y } = this.shelf;
    const tall = this.rows * ROW;
    if (y + ROW > tall) throw new Error("No room left for signs");
    this.shelf.x += w;
    ctx.fillStyle = style.paper;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = style.ink;
    ctx.lineWidth = 6;
    ctx.strokeRect(x + 9, y + 9, w - 18, h - 18);
    ctx.fillStyle = style.ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const each = (h - 30) / lines.length;
    lines.forEach((line, i) => {
      let size = each * 0.86;
      const font = () => (ctx.font = `800 ${size}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`);
      font();
      size *= Math.min(1, (w - 50) / ctx.measureText(line).width);
      font();
      ctx.fillText(line, x + w / 2, y + 15 + each * (i + 0.54));
    });
    const plane = MeshBuilder.CreatePlane("sign", { width, height }, this.scene);
    const [u0, u1, v0, v1] = [(x + 2) / ATLAS, (x + w - 2) / ATLAS, 1 - (y + h - 2) / tall, 1 - (y + 2) / tall];
    const uv = plane.getVerticesData(VertexBuffer.UVKind) as Float32Array;
    for (let i = 0; i < uv.length; i += 2) {
      uv[i] = uv[i] < 0.5 ? u0 : u1;
      uv[i + 1] = uv[i + 1] < 0.5 ? v0 : v1;
    }
    plane.setVerticesData(VertexBuffer.UVKind, uv);
    this.place(plane, at, turn);
    this.keep(this.signs, plane);
    this.at(0, 0, 0, 0, () => this.box([width + 0.12, height + 0.12, 0.08], [at[0] + Math.sin(turn?.[1] ?? 0) * 0.055, at[1], at[2] + Math.cos(turn?.[1] ?? 0) * 0.055], "#2a2624", turn));
  }

  /** A picture on a wall, facing -z. `paint` draws it into a box of this many pixels. */
  poster(width: number, height: number, at: Three, paint: (c: CanvasRenderingContext2D, w: number, h: number) => void, turn?: Three): void {
    const c = this.atlas.getContext() as CanvasRenderingContext2D;
    // Two shelves high: a face needs more room than a word
    const [h, tall] = [ROW * 2, this.rows * ROW];
    const w = Math.round((h * width) / height);
    if (!this.gallery || this.gallery.x + w > ATLAS) {
      this.gallery = { x: 0, y: this.shelf.y + (this.shelf.x > 0 ? ROW : 0) };
      this.shelf = { x: 0, y: this.gallery.y + h };
    }
    const { x, y } = this.gallery;
    if (y + h > tall) throw new Error("No room left for posters");
    this.gallery.x += w;
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    paint(c, w, h);
    c.restore();
    const plane = MeshBuilder.CreatePlane("poster", { width, height }, this.scene);
    const uv = plane.getVerticesData(VertexBuffer.UVKind) as Float32Array;
    for (let i = 0; i < uv.length; i += 2) {
      uv[i] = (uv[i] < 0.5 ? x + 1 : x + w - 1) / ATLAS;
      uv[i + 1] = 1 - (uv[i + 1] < 0.5 ? y + h - 1 : y + 1) / tall;
    }
    plane.setVerticesData(VertexBuffer.UVKind, uv);
    this.place(plane, at, turn);
    this.keep(this.signs, plane);
  }

  /** A finished model, standing among the rest. */
  guest(model: { root: TransformNode; meshes: Mesh[] } | null, at: Three): void {
    if (!model) return;
    const spot = Vector3.TransformCoordinates(new Vector3(...at), this.frame);
    model.root.position.copyFrom(spot);
    for (const m of model.meshes) {
      m.computeWorldMatrix(true);
      this.shadows.addShadowCaster(m);
    }
  }

  /** Something to bump into. Invisible: draw it with the others. */
  solid(size: Three, at: Three, turn?: Three): Mesh {
    const m = MeshBuilder.CreateBox("solid", { width: size[0], height: size[1], depth: size[2] }, this.scene);
    this.place(m, at, turn);
    m.isVisible = false;
    const solid = makeStatic(m, this.scene);
    if (this.group) this.solids.set(this.group, [...(this.solids.get(this.group) ?? []), solid]);
    return m;
  }

  /** A round hill to walk on. Invisible: draw it with a ball of the same size. */
  mound(size: Three, at: Three): void {
    const m = MeshBuilder.CreateSphere("mound", { diameterX: size[0], diameterY: size[1], diameterZ: size[2], segments: 12 }, this.scene);
    this.place(m, at);
    m.isVisible = false;
    makeStatic(m, this.scene, PhysicsShapeType.CONVEX_HULL);
  }

  /** A box you see and bump into. */
  block(size: Three, at: Three, color: string, turn?: Three): void {
    this.box(size, at, color, turn);
    this.solid(size, at, turn);
  }

  /** Glue it all together. Call once, at the end. */
  private readonly after: (() => void)[] = [];
  /** Once everything is built. */
  onFinish(f: () => void): void {
    this.after.push(f);
  }

  finish(): void {
    this.atlas.update();
    const glue = (from: Map<string, Mesh[]>, mat: StandardMaterial | PBRMaterial, casts: boolean) => {
      for (const [group, meshes] of from) {
        const m = Mesh.MergeMeshes(meshes, true, true) as Mesh;
        m.material = mat;
        m.isPickable = false;
        m.hasVertexAlpha = false; // that number says what it's made of
        m.receiveShadows = true;
        if (casts) this.shadows.addShadowCaster(m);
        if (casts || mat === this.signMat) m.metadata = { dark: true };
        if (group) {
          m.parent = this.node(group);
        }
        m.freezeWorldMatrix();
      }
    };
    glue(this.painted, this.paint, true);
    for (const [color, meshes] of this.lit) {
      const lamp = new StandardMaterial(`lamp ${color}`, this.scene);
      lamp.disableLighting = true;
      lamp.emissiveColor = Color3.FromHexString(color);
      glue(meshes, lamp, false);
    }
    glue(this.signs, this.signMat, false);
    for (const f of this.after) f();
  }

  /** Groups you don't see for now, whatever the story says. You still bump into what's shown. */
  private readonly veiled = new Set<string>();
  private readonly shown = new Map<string, boolean>();
  veil(groups: readonly string[], on: boolean): void {
    for (const g of groups) {
      if (on) this.veiled.add(g);
      else this.veiled.delete(g);
      this.node(g).setEnabled(!on && (this.shown.get(g) ?? true));
    }
  }

  show(group: string, visible: boolean): void {
    this.shown.set(group, visible);
    this.node(group).setEnabled(visible && !this.veiled.has(group));
    // What you can't see, you can't bump into.
    for (const s of this.solids.get(group) ?? []) s.shape.filterMembershipMask = visible ? LAYER.world : 0;
  }

  protected node(group: string): TransformNode {
    let n = this.groups.get(group);
    if (!n) this.groups.set(group, (n = new TransformNode(`group ${group}`, this.scene)));
    return n;
  }

  protected add(m: Mesh, at: Three, color: string, turn?: Three, to = this.painted, shade: (x: number, y: number, z: number) => number = () => 1, kind = this.kindFor(color)): void {
    const c = Color3.FromHexString(color);
    const p = m.getVerticesData(VertexBuffer.PositionKind) as ArrayLike<number>;
    const colors = new Float32Array((p.length / 3) * 4);
    for (let i = 0; i < p.length / 3; i++) {
      const s = shade(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
      colors.set([c.r * s, c.g * s, c.b * s, kindNumber(kind)], i * 4);
    }
    m.setVerticesData(VertexBuffer.ColorKind, colors);
    m.setVerticesData(VertexBuffer.UVKind, new Float32Array((p.length / 3) * 2)); // all pieces need the same kinds of data
    this.place(m, at, turn);
    this.keep(to, m);
  }

  protected keep(list: Map<string, Mesh[]>, m: Mesh): void {
    list.set(this.group, [...(list.get(this.group) ?? []), m]);
  }

  private place(m: Mesh, at: Three, turn?: Three): void {
    const own = Matrix.Compose(Vector3.One(), turn ? Quaternion.FromEulerAngles(...turn) : Quaternion.Identity(), new Vector3(...at)).multiply(this.frame);
    const [size, q, p] = [new Vector3(), new Quaternion(), new Vector3()];
    own.decompose(size, q, p);
    m.rotationQuaternion = q;
    m.position = p;
    m.computeWorldMatrix(true);
  }
}

/** A glow around lamps. Walls and people don't shine, but they do block the light behind them. */
export function makeGlow(scene: Scene, intensity: number): GlowLayer {
  const glow = new GlowLayer("glow", scene);
  glow.intensity = intensity;
  const isDark = (m: { metadata: unknown }) => (m.metadata as { dark?: boolean } | null)?.dark === true;
  glow.customEmissiveColorSelector = (mesh, _part, material, result) => {
    const c = (material as StandardMaterial).emissiveColor as Color3 | undefined;
    if (isDark(mesh) || !c) result.set(0, 0, 0, 1);
    else result.set(c.r, c.g, c.b, material.alpha);
  };
  glow.customEmissiveTextureSelector = (mesh, _part, material) => (isDark(mesh) ? null : (material as StandardMaterial).emissiveTexture) as Texture;
  return glow;
}

/** @param size width, height, depth */
export function rockMesh(scene: Scene, size: Three, seed: number, detail = Math.max(...size) > 20 ? 7 : Math.max(...size) > 3 ? 8 : 4, ledges = 1): Mesh {
  const m = MeshBuilder.CreateIcoSphere("rock", { radius: 0.5, subdivisions: detail, flat: false }, scene);
  const p = m.getVerticesData(VertexBuffer.PositionKind) as Float32Array;
  for (let i = 0; i < p.length; i += 3) {
    const [x, y, z] = [p[i], p[i + 1], p[i + 2]];
    const lumps = 0.16 * Math.sin(x * 9 + seed) + 0.13 * Math.sin(z * 11 + seed * 2.3) + 0.1 * Math.sin(y * 13 + seed * 3.1);
    const cuts = 0.06 * Math.sin(x * 23 + z * 17 + seed * 1.7) + 0.05 * Math.sin(z * 29 - x * 13 + y * 7 + seed * 4.1) + 0.03 * Math.sin(x * 47 + y * 31 + seed);
    const bump = 1 + lumps + cuts;
    // Ledges, like desert rock: steep, then a step back
    const steps = (y + 0.5) * 6 + 0.25 * Math.sin(x * 7 + z * 5 + seed);
    const ledge = Math.floor(steps) + Math.min(1, Math.max(0, ((steps % 1) - 0.72) / 0.28)) ** 2;
    const terrace = ledge / 6 - 0.5;
    const inward = 1 - 0.09 * ledges * (steps % 1);
    p[i] = x * bump * inward * size[0];
    p[i + 1] = (y * (1 - 0.45 * ledges) + terrace * 0.45 * ledges) * (1 + lumps * (1 - ledges)) * size[1];
    p[i + 2] = z * bump * inward * size[2];
  }
  m.setVerticesData(VertexBuffer.PositionKind, p);
  // Corners at the same spot share their light, or every triangle would show.
  const spots = new Map<string, number>();
  const same = Int32Array.from({ length: p.length / 3 }, (_, i) => {
    const key = [0, 1, 2].map((k) => Math.round((p[i * 3 + k] / size[k]) * 4000)).join();
    return spots.get(key) ?? (spots.set(key, i), i);
  });
  const normals = new Float32Array(p.length);
  VertexData.ComputeNormals(p, Array.from(m.getIndices() as ArrayLike<number>, (i) => same[i]), normals);
  same.forEach((from, i) => normals.copyWithin(i * 3, from * 3, from * 3 + 3));
  m.setVerticesData(VertexBuffer.NormalKind, normals);
  return m;
}

export function makeStatic(mesh: Mesh, scene: Scene, shape = PhysicsShapeType.BOX): PhysicsAggregate {
  const a = new PhysicsAggregate(mesh, shape, { mass: 0, friction: 0.8 }, scene);
  a.shape.filterMembershipMask = LAYER.world;
  a.shape.filterCollideMask = LAYER.crate | LAYER.fighter;
  return a;
}

/** Something light enough to push around. */
export function makeCrate(mesh: Mesh, scene: Scene): PhysicsBody {
  const crate = new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass: 8, friction: 0.6, restitution: 0.05 }, scene);
  crate.shape.filterMembershipMask = LAYER.crate;
  crate.shape.filterCollideMask = LAYER.world | LAYER.crate | LAYER.fighter;
  return crate.body;
}
