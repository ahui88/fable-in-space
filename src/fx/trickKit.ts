// ─────────────────────────────────────────────────────────────────────────────
// TRICK KIT — what the six tricks look like: the ring around somebody who's open,
// the line between the Kevins, receipts, wings, desk lamps in the dark, a tongue,
// sleepy eyelids. Only looks. The rules are in src/combat/tricks/.
// ─────────────────────────────────────────────────────────────────────────────

import { Color3, Mesh, MeshBuilder, StandardMaterial, TransformNode, Vector3, type Scene } from "../core/babylon";
import { PBRMaterial, type Material } from "../core/babylonModels";
import { PaintedTexture } from "../look/painted";
import { surface, tint } from "../look/surface";
import { ground } from "../real/body";
import { realLook } from "../real/look";

export const GOLD = new Color3(1, 0.85, 0.4);
export const PURPLE = new Color3(0.75, 0.25, 1);
const ICE = new Color3(0.4, 0.8, 1);
/** Drawn after the dark, so they shine through it. */
const THROUGH_THE_DARK = 2000;

/** Height of what you see: the lifelike street isn't flat. */
const floor = (x: number, y: number, z: number) => y + (realLook.on && Math.abs(y) < 0.1 ? ground.height(x, z) : 0);

/** Things that belong to one trick, and go with it. */
export class TrickKit {
  private readonly own: (Mesh | TransformNode | Material)[] = [];
  private readonly lights = new Map<string, StandardMaterial>();

  constructor(readonly scene: Scene) {}

  keep<T extends Mesh | TransformNode | Material>(thing: T): T {
    this.own.push(thing);
    if (thing instanceof Mesh) thing.isPickable = false;
    return thing;
  }

  /** Something that shines, with no shadows on it. */
  light(color: Color3, alpha = 1): StandardMaterial {
    const key = `${color.toHexString()} ${alpha}`;
    let m = this.lights.get(key);
    if (!m) {
      m = this.keep(new StandardMaterial(`trick ${key}`, this.scene));
      m.disableLighting = true;
      m.emissiveColor = color;
      m.alpha = alpha;
      m.backFaceCulling = false;
      this.lights.set(key, m);
    }
    return m;
  }

  dispose(): void {
    for (const x of this.own) x.dispose();
  }
}

/** Around somebody who can be hurt now. It shrinks as the time runs out. */
export class OpenRing {
  private readonly ring: Mesh;
  constructor(kit: TrickKit) {
    this.ring = kit.keep(MeshBuilder.CreateTorus("open ring", { diameter: 2, thickness: 0.07, tessellation: 48 }, kit.scene));
    this.ring.material = kit.light(GOLD);
    this.ring.setEnabled(false);
  }
  /** @param share of the time left, 0..1. Null: closed. */
  update(at: Vector3, size: number, share: number | null): void {
    this.ring.setEnabled(share !== null);
    if (share === null) return;
    this.ring.position.set(at.x, floor(at.x, at.y, at.z) + 0.1, at.z);
    const s = size * (0.55 + 0.75 * share);
    this.ring.scaling.set(s, 1, s);
  }
}

/** A line of light with forms running along it: one signs, the other approves. */
export class Approval {
  private readonly line: Mesh;
  private readonly forms: Mesh[];
  private time = 0;
  /** Just used: thicker for a moment. */
  private busy = 0;
  constructor(kit: TrickKit) {
    this.line = kit.keep(MeshBuilder.CreateCylinder("approval", { diameter: 0.05, height: 1, tessellation: 8 }, kit.scene));
    this.line.material = kit.light(ICE);
    this.forms = [0, 1, 2, 3].map(() => {
      const f = kit.keep(MeshBuilder.CreatePlane("form", { width: 0.22, height: 0.3, sideOrientation: 2 }, kit.scene));
      f.material = kit.light(new Color3(0.85, 0.95, 1));
      f.billboardMode = 7;
      return f;
    });
  }
  pulse(): void {
    this.busy = 0.25;
  }
  update(dt: number, a: Vector3, b: Vector3, on: boolean): void {
    for (const m of [this.line, ...this.forms]) m.setEnabled(on);
    if (!on) return;
    this.time += dt;
    this.busy = Math.max(0, this.busy - dt);
    const way = b.subtract(a);
    this.line.position.copyFrom(a).addInPlace(way.scale(0.5));
    this.line.scaling.set(1 + this.busy * 14, way.length(), 1 + this.busy * 14);
    this.line.rotation.set(Math.PI / 2, Math.atan2(way.x, way.z), 0);
    this.line.rotation.x -= Math.atan2(way.y, Math.hypot(way.x, way.z));
    this.forms.forEach((f, i) => {
      const t = (this.time * 0.45 + i / 2) % 1;
      f.position.copyFrom(a).addInPlace(way.scale(i < 2 ? t : 1 - t)).addInPlaceFromFloats(0, 0.16, 0);
    });
  }
}

/** One paper for everything you did to him. */
export class Receipts {
  private readonly papers: Mesh[];
  constructor(kit: TrickKit, anchor: TransformNode, most: number) {
    const w = 64, h = 160;
    const t = new PaintedTexture("receipt", { width: w, height: h }, kit.scene, true);
    const c = t.getContext() as CanvasRenderingContext2D;
    c.fillStyle = "#fbfaf2";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#3a3f4a";
    for (let y = 12; y < 120; y += 10) c.fillRect(8, y, 14 + ((y * 7) % 26), 3), c.fillRect(44, y, 12, 3);
    c.fillStyle = "#b3261e";
    c.fillRect(8, 132, 48, 10);
    t.update();
    const paint = kit.keep(new PBRMaterial("receipt", kit.scene));
    paint.albedoTexture = t;
    paint.emissiveColor = new Color3(0.16, 0.16, 0.15);
    paint.metallic = 0;
    paint.roughness = 0.9;
    paint.backFaceCulling = false;
    paint.onDisposeObservable.add(() => t.dispose());
    this.papers = Array.from({ length: most }, (_, i) => {
      const k = (i - (most - 1) / 2) / most;
      const p = kit.keep(MeshBuilder.CreatePlane("receipt", { width: 0.15, height: 0.38, sideOrientation: 2 }, kit.scene));
      p.material = paint;
      p.parent = anchor;
      p.position.set(k * 0.95, 1.28 - Math.abs(k) * 0.3, -0.43);
      p.rotation.set(0.75, 0, -k * 1.1);
      p.setEnabled(false);
      return p;
    });
  }
  show(n: number): void {
    this.papers.forEach((p, i) => p.setEnabled(i < n));
  }
}

/** Around a spinning shell: red, because you can parry it. His eyes are inside. */
export class SpinRim {
  private readonly rims: Mesh[];
  private readonly paint: StandardMaterial;
  constructor(kit: TrickKit) {
    this.paint = kit.keep(new StandardMaterial("spin rim", kit.scene));
    this.paint.disableLighting = true;
    this.rims = [1, 1.28].map((size) => {
      const r = kit.keep(MeshBuilder.CreateTorus("spin rim", { diameter: 2.1 * size, thickness: size === 1 ? 0.09 : 0.035, tessellation: 44 }, kit.scene));
      r.material = this.paint;
      r.setEnabled(false);
      return r;
    });
  }
  /** @param heat 0: none. 1: here he comes. 2: now! */
  update(at: Vector3, heat: number, time: number): void {
    const now = heat >= 1.5;
    this.paint.emissiveColor.set(now ? 1.7 : 0.95, now ? 0.2 : 0.07, now ? 0.12 : 0.04);
    this.rims.forEach((r, i) => {
      r.setEnabled(heat > 0.05 && (i === 0 || heat >= 1));
      r.position.copyFrom(at);
      r.scaling.setAll(Math.min(1, heat) * (now ? 1.12 : 1) * (1 + 0.04 * Math.sin(time * 24)));
      r.rotation.set(0.12 * Math.sin(time * 9 + i), 0, 0.12 * Math.cos(time * 9 + i));
    });
  }
}

/** Four thin wings, and the two lids they live under. */
export class Wings {
  private readonly all: TransformNode;
  private readonly wings: { hinge: TransformNode; side: number; back: boolean }[] = [];
  private readonly lids: { hinge: TransformNode; side: number }[] = [];
  private time = 0;
  private out = 0;
  constructor(kit: TrickKit, anchor: TransformNode) {
    this.all = kit.keep(new TransformNode("wings", kit.scene));
    this.all.parent = anchor;
    this.all.position.set(0, 1.12, -0.2);
    const skin = kit.light(new Color3(0.62, 0.8, 0.72), 0.42);
    const vein = kit.light(new Color3(0.2, 0.32, 0.26), 0.9);
    const shell = kit.keep(surface("wing case", kit.scene, { kind: "metal", scale: 1 }));
    for (const side of [-1, 1]) {
      for (const back of [false, true]) {
        const hinge = kit.keep(new TransformNode("hinge", kit.scene));
        hinge.parent = this.all;
        const length = back ? 0.85 : 1.35;
        const w = kit.keep(MeshBuilder.CreateDisc("wing", { radius: 0.5, tessellation: 28, sideOrientation: 2 }, kit.scene));
        w.parent = hinge;
        w.rotation.x = Math.PI / 2;
        w.scaling.set(length, back ? 0.42 : 0.5, 1);
        w.position.set(side * length * 0.5, 0, back ? -0.22 : 0);
        w.material = skin;
        for (const z of [-0.07, 0.07]) {
          const v = kit.keep(MeshBuilder.CreateBox("vein", { width: length * 0.86, height: 0.008, depth: 0.014 }, kit.scene));
          v.parent = w.parent;
          v.position.set(side * length * 0.46, 0.006, (back ? -0.22 : 0) + z);
          v.rotation.y = side * z * 1.6;
          v.material = vein;
        }
        this.wings.push({ hinge, side, back });
      }
      const hinge = kit.keep(new TransformNode("lid hinge", kit.scene));
      hinge.parent = this.all;
      const lid = kit.keep(MeshBuilder.CreateSphere("wing case", { diameterX: 0.36, diameterY: 0.16, diameterZ: 0.84, segments: 12 }, kit.scene));
      tint(lid, "#12251c", "metal");
      lid.material = shell;
      lid.parent = hinge;
      lid.position.set(side * 0.1, 0.04, -0.36);
      this.lids.push({ hinge, side });
    }
    this.all.setEnabled(false);
  }
  update(dt: number, isOut: boolean): void {
    this.out += ((isOut ? 1 : 0) - this.out) * (1 - Math.exp(-9 * dt));
    this.all.setEnabled(this.out > 0.03);
    if (this.out <= 0.03) return;
    this.time += dt;
    const beat = Math.sin(this.time * 62);
    for (const { hinge, side, back } of this.wings) {
      hinge.scaling.setAll(this.out);
      hinge.rotation.set(0, side * (1 - this.out) * 1.3, side * (0.28 + beat * (back ? 0.4 : 0.55)) * this.out);
    }
    for (const { hinge, side } of this.lids) {
      hinge.scaling.setAll(Math.min(1, this.out * 1.6));
      hinge.rotation.set(0.9 * this.out, side * 1.05 * this.out, 0);
    }
  }
}

/** Where he's going to land. */
export class Shadow {
  private readonly rim: Mesh;
  private readonly disc: Mesh;
  private readonly fill: Mesh;
  constructor(kit: TrickKit, private readonly radius: number) {
    this.rim = kit.keep(MeshBuilder.CreateTorus("landing rim", { diameter: radius * 2, thickness: 0.16, tessellation: 56 }, kit.scene));
    this.rim.material = kit.light(Color3.Lerp(PURPLE, Color3.White(), 0.6));
    const disc = (color: Color3, alpha: number) => {
      const d = kit.keep(MeshBuilder.CreateDisc("landing", { radius, tessellation: 56 }, kit.scene));
      d.rotation.x = Math.PI / 2;
      d.material = kit.light(color, alpha);
      return d;
    };
    this.disc = disc(Color3.Black(), 0.45);
    this.fill = disc(PURPLE, 0.45);
    this.update(null, 0);
  }
  update(at: Vector3 | null, t: number): void {
    for (const m of [this.rim, this.disc, this.fill]) m.setEnabled(at !== null);
    if (!at) return;
    const y = floor(at.x, at.y, at.z);
    this.rim.position.set(at.x, y + 0.1, at.z);
    this.disc.position.set(at.x, y + 0.08, at.z);
    this.fill.position.set(at.x, y + 0.09, at.z);
    this.fill.scaling.setAll(Math.max(0.01, Math.min(1, t)));
    this.disc.scaling.setAll(0.35 + 0.3 * t);
  }
  get size(): number {
    return this.radius;
  }
}

/**
 * Lights out. A few dark balls around the camera, one in the other: whatever is farther away than the hero
 * disappears, and a few meters around him stay as they were. No lamp has to be dimmed for it,
 * so it works in every place and every look.
 */
export class Dark {
  private readonly balls: Mesh[];
  private depth = 0;
  constructor(kit: TrickKit) {
    this.balls = [0.45, 0.5, 0.55, 0.6, 0.6].map((alpha, i) => {
      const b = kit.keep(MeshBuilder.CreateSphere("dark", { diameter: 2, segments: 24, sideOrientation: 1 }, kit.scene));
      const m = kit.keep(new StandardMaterial(`dark ${i}`, kit.scene));
      m.disableLighting = true;
      m.emissiveColor = new Color3(0.004, 0.006, 0.014);
      m.diffuseColor = m.specularColor = Color3.Black();
      m.alpha = alpha;
      m.disableDepthWrite = true;
      b.material = m;
      b.metadata = { dark: true, alpha };
      b.alphaIndex = THROUGH_THE_DARK - 10 + i;
      b.alwaysSelectAsActiveMesh = true;
      b.setEnabled(false);
      return b;
    });
  }
  get isNight(): boolean {
    return this.depth > 0.5;
  }
  update(dt: number, on: boolean, hero: Vector3): void {
    this.depth += ((on ? 1 : 0) - this.depth) * (1 - Math.exp(-(on ? 5 : 9) * dt));
    const eye = this.balls[0].getScene().activeCamera?.globalPosition;
    this.balls.forEach((b, i) => {
      b.setEnabled(this.depth > 0.02 && !!eye);
      if (!eye) return;
      b.position.copyFrom(eye);
      b.scaling.setAll(Vector3.Distance(eye, hero) + 1.7 + i * 0.55);
      (b.material as StandardMaterial).alpha = b.metadata.alpha * this.depth;
    });
  }
}

/** A soft round light, as a picture. */
export function softLight(kit: TrickKit): PaintedTexture {
  const t = new PaintedTexture("lamplight", 64, kit.scene, false);
  const c = t.getContext() as CanvasRenderingContext2D;
  const g = c.createRadialGradient(32, 32, 1, 32, 32, 31);
  for (const [at, a] of [[0, 1], [0.12, 0.62], [0.3, 0.26], [0.55, 0.075], [0.85, 0.008], [1, 0]]) g.addColorStop(at, `rgba(255,255,255,${a})`);
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  t.update();
  t.hasAlpha = true;
  return t;
}

/** A desk lamp, all you see of him in the dark. Or just a desk lamp. */
export class Lamp {
  readonly root: TransformNode;
  private readonly bulb: StandardMaterial;
  private readonly glow: Mesh;
  private time = Math.random() * 9;
  constructor(kit: TrickKit, halo: PaintedTexture) {
    const { scene } = kit;
    this.root = kit.keep(new TransformNode("desk lamp", scene));
    const through = (m: Mesh, paint: StandardMaterial): Mesh => {
      kit.keep(m).parent = this.root;
      m.material = paint;
      m.alphaIndex = THROUGH_THE_DARK;
      return m;
    };
    const late = (color: Color3): StandardMaterial => {
      const m = kit.keep(new StandardMaterial("lamp", scene));
      m.disableLighting = true;
      m.diffuseColor = m.specularColor = Color3.Black();
      m.emissiveColor = color;
      m.alpha = 0.995; // drawn with the glass, after the dark
      m.forceDepthWrite = true;
      m.backFaceCulling = false;
      return m;
    };
    this.bulb = late(new Color3(1, 0.86, 0.55));
    const green = late(new Color3(0.03, 0.2, 0.13));
    through(MeshBuilder.CreateCylinder("shade", { diameterTop: 0.1, diameterBottom: 0.36, height: 0.24, tessellation: 24, cap: 2 }, scene), green).position.y = 0.06;
    through(MeshBuilder.CreateSphere("bulb", { diameter: 0.17, segments: 10 }, scene), this.bulb).position.y = -0.06;
    const arm = through(MeshBuilder.CreateTube("arm", { path: [[0, 0.16, 0], [0, 0.34, -0.1], [0, 0.3, -0.36], [0, 0.02, -0.52]].map(([x, y, z]) => new Vector3(x, y, z)), radius: 0.018, tessellation: 6 }, scene), green);
    arm.metadata = { dark: true };
    this.glow = through(MeshBuilder.CreatePlane("lamplight", { size: 2 }, scene), late(new Color3(0.9, 0.68, 0.32)));
    const g = this.glow.material as StandardMaterial;
    g.opacityTexture = halo;
    g.forceDepthWrite = false;
    g.disableDepthWrite = true;
    g.alphaMode = 1;
    this.glow.billboardMode = 7;
    this.glow.metadata = { dark: true };
    this.root.scaling.setAll(1.25);
    this.show(false);
  }
  show(on: boolean): void {
    this.root.setEnabled(on);
  }
  /** @param alive 0: hangs still. 1: somebody is carrying it. @param nervous about to bite */
  update(dt: number, at: Vector3, yaw: number, alive: number, nervous: number): void {
    this.time += dt;
    const t = this.time;
    const sway = alive * Math.sin(t * 4.6);
    this.root.position.set(at.x, at.y + alive * Math.abs(Math.cos(t * 4.6)) * 0.1, at.z);
    this.root.rotation.set(alive * 0.12 * Math.sin(t * 2.3), yaw, sway * 0.42);
    const cut = alive > 0 && Math.sin(t * 23) * Math.sin(t * 5.1) > 0.74 - nervous * 0.75 ? 0.25 : 1;
    this.bulb.emissiveColor.set(1.1 * cut, 0.94 * cut, 0.6 * cut);
    (this.glow.material as StandardMaterial).alpha = 0.75 * cut;
  }
}

/** From his mouth down to the floor, and along it. */
export class Tongue {
  private readonly rope: Mesh;
  private readonly tip: Mesh;
  private readonly path = Array.from({ length: 15 }, () => new Vector3());
  constructor(kit: TrickKit) {
    const m = kit.keep(new PBRMaterial("tongue", kit.scene));
    m.albedoColor = new Color3(0.46, 0.085, 0.12);
    m.metallic = 0;
    m.roughness = 0.38;
    this.rope = kit.keep(MeshBuilder.CreateTube("tongue", { path: this.path.map((_, i) => new Vector3(0, 0, i)), radiusFunction: (i) => 0.17 - 0.07 * Math.sin((i / 14) * Math.PI), tessellation: 14, updatable: true }, kit.scene));
    this.rope.alwaysSelectAsActiveMesh = true;
    this.tip = kit.keep(MeshBuilder.CreateSphere("tongue tip", { diameterX: 0.52, diameterY: 0.24, diameterZ: 0.62, segments: 12 }, kit.scene));
    for (const x of [this.rope, this.tip]) {
      x.material = m;
      x.metadata = { dark: true };
    }
    this.update(null, null);
  }
  /** @param slack 0: taut, straight through the air. 1: it has dropped to the floor. */
  update(from: Vector3 | null, to: Vector3 | null, slack = 0, time = 0): void {
    for (const m of [this.rope, this.tip]) m.setEnabled(from !== null);
    if (!from || !to) return;
    const side = new Vector3(to.z - from.z, 0, from.x - to.x).normalize();
    this.path.forEach((p, i) => {
      const t = i / (this.path.length - 1);
      Vector3.LerpToRef(from, to, t, p);
      // It hangs out of his mouth, and most of it lies on the floor, straining to get loose.
      const drop = to.y + (from.y - to.y) * Math.pow(1 - t, 3.2);
      p.y += (drop - p.y) * slack;
      const pull = slack * Math.sin(t * Math.PI) * (Math.sin(t * 9 + time * 21) * 0.07 + Math.sin(time * 6) * 0.05);
      p.addInPlace(side.scale(pull));
    });
    MeshBuilder.CreateTube("tongue", { path: this.path, radiusFunction: (i) => 0.17 - 0.07 * Math.sin((i / 14) * Math.PI), instance: this.rope });
    this.tip.position.copyFrom(to);
    this.tip.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
  }
}

/** One head of the Committee: its vote, and its eyelid. */
export class Member {
  private readonly lid: Mesh;
  private readonly vote: Mesh;
  private readonly red: Material;
  private readonly purple: Material;
  constructor(kit: TrickKit, private readonly size: number) {
    this.lid = kit.keep(MeshBuilder.CreateSphere("eyelid", { diameter: size * 2.25, segments: 14 }, kit.scene));
    tint(this.lid, "#5d2d6c", "leather");
    this.lid.material = kit.keep(surface("eyelid", kit.scene, { kind: "leather", scale: 1 }));
    this.vote = kit.keep(MeshBuilder.CreatePolyhedron("vote", { type: 1, size: 0.07 }, kit.scene));
    this.red = kit.light(new Color3(1, 0.1, 0.05));
    this.purple = kit.light(PURPLE);
    this.vote.setEnabled(false);
  }
  update(eye: Vector3, asleep: boolean, vote: "red" | "purple" | null, time: number): void {
    this.lid.setEnabled(asleep);
    this.lid.position.copyFrom(eye);
    this.vote.setEnabled(vote !== null);
    if (!vote) return;
    this.vote.material = vote === "red" ? this.red : this.purple;
    this.vote.position.set(eye.x, eye.y + this.size + 0.2, eye.z);
    this.vote.rotation.y = time * 3;
  }
}
