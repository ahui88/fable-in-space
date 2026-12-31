// ─────────────────────────────────────────────────────────────────────────────
// REAL ROBOTS — the lifelike robots: machines in photographed clothes, with neon and holograms.
//
// The game goes on moving its old robots, part by part (enemies/enemyPose.ts). Nobody sees those
// parts anymore: they are the bones of the new body, which is one skin over all of them.
// Made in scripts/real-robots/. What a shot can hit is a rough shape of the new body per part.
//
// The eyes stay the warning. Everything else that shines is one steady color that isn't yellow,
// red or purple, and never as bright.
// ─────────────────────────────────────────────────────────────────────────────

import { ROBOT_LIGHT, type RealRobotKind, type RobotLight } from "../config/realRobotData";
import { Color3, Matrix, Mesh, StandardMaterial, type Texture, type GlowLayer, type Scene, TransformNode, type ShadowGenerator } from "../core/babylon";
import { Bone, PBRMaterial, Skeleton, VertexData, type Material } from "../core/babylonModels";
import { unpack } from "../core/packed";
import type { Graphics } from "../look/film";
import { personPicture } from "./skin";

const files = import.meta.glob("../assets/real/robot-*.bin", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

type Range = [at: number, count: number];
interface Head {
  bones: { name: string; parent: string | null; at: [number, number, number] }[];
  parts: Record<Part, Record<"p" | "n" | "u" | "j" | "w" | "i", Range>>;
  hits: Record<string, Record<"p" | "i", Range>>;
}
type Part = "hard" | "cloth" | "neon" | "hot" | "eye" | "field" | "holo";

/** One kind of robot, ready to be copied. */
interface Kit {
  bones: Head["bones"];
  parts: Map<Part, Mesh>;
  hits: Map<string, Mesh>;
  /** The clothes without their color, for whoever brings his own. Loaded when somebody does. */
  bare: () => Texture | null;
  mats: { hard: PBRMaterial; cloth: PBRMaterial | null; field: PBRMaterial | null; holo: StandardMaterial };
}

const kits = new Map<RealRobotKind, Kit>();
let loading: Promise<void> | null = null;
let home: Scene | null = null;

/** Fetches all of them, one after another. Until a kind is here, it looks the way it did. */
export function loadRobots(scene: Scene): Promise<void> {
  if (home !== scene) {
    home = scene;
    kits.clear();
    loading = null;
    scene.onDisposeObservable.addOnce(() => kits.clear());
  }
  return (loading ??= (async () => {
    for (const kind of ["rusher", "drone", "shield", "boss"] as const) {
      try {
        const kit = await read(kind, scene);
        if (home === scene) kits.set(kind, kit);
      } catch (e) {
        console.warn(`The ${kind} stays as it was`, e);
      }
    }
  })());
}

async function read(kind: RealRobotKind, scene: Scene): Promise<Kit> {
  const raw = await unpack(files[`../assets/real/robot-${kind}.bin`]);
  const long = new DataView(raw).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, long))) as Head;
  const from = 4 + long;
  const floats = ([at, n]: Range) => new Float32Array(raw, from + at, n);
  const whole = ([at, n]: Range) => new Uint32Array(raw, from + at, n);
  const bytes = ([at, n]: Range) => new Uint8Array(raw, from + at, n);
  const make = (name: string, data: VertexData): Mesh => {
    const m = new Mesh(name, scene);
    data.applyToMesh(m);
    m.isPickable = false;
    m.setEnabled(false);
    return m;
  };
  const parts = new Map<Part, Mesh>();
  for (const [name, a] of Object.entries(head.parts) as [Part, Head["parts"][Part]][]) {
    const d = new VertexData();
    d.positions = floats(a.p);
    d.normals = Float32Array.from(new Int16Array(raw, from + a.n[0], a.n[1]), (v) => v / 32767);
    d.uvs = floats(a.u).map((v, i) => (i % 2 ? 1 - v : v)); // pictures start at the top
    d.indices = whole(a.i);
    d.matricesIndices = Float32Array.from(bytes(a.j));
    d.matricesWeights = Float32Array.from(bytes(a.w), (v) => v / 255);
    const m = make(`real ${kind} ${name}`, d);
    m.numBoneInfluencers = name === "cloth" ? 4 : 1;
    parts.set(name, m);
  }
  const hits = new Map<string, Mesh>();
  for (const [name, a] of Object.entries(head.hits)) {
    const d = new VertexData();
    d.positions = floats(a.p);
    d.indices = whole(a.i);
    const normals: number[] = [];
    VertexData.ComputeNormals(d.positions, d.indices, normals);
    d.normals = normals;
    hits.set(name, make(`hit ${kind} ${name}`, d));
  }
  let bare: Texture | null | undefined;
  return { bones: head.bones, parts, hits, mats: materials(kind, scene), bare: () => (bare ??= personPicture(`robot-${kind}`, "cloth", "bare", scene, { light: 512, medium: 1024, full: 1024 }, true)) };
}

function materials(kind: RealRobotKind, scene: Scene): Kit["mats"] {
  const big = kind === "boss" ? 2048 : 1024;
  const picture = (part: string, what: string, isColor: boolean, most = big): Texture | null => {
    const size: Record<Graphics, number> = { light: 512, medium: Math.min(1024, most), full: most };
    return personPicture(`robot-${kind}`, part, what, scene, size, isColor);
  };
  const hard = new PBRMaterial(`robot ${kind} hard`, scene);
  hard.albedoTexture = picture("hard", "col", true);
  hard.bumpTexture = picture("hard", "nrm", false);
  hard.invertNormalMapY = true;
  hard.metallicTexture = picture("hard", "spc", false, big / 2); // red: how hidden, green: how rough, blue: how much metal
  hard.useAmbientOcclusionFromMetallicTextureRed = true;
  hard.useRoughnessFromMetallicTextureAlpha = false;
  hard.useRoughnessFromMetallicTextureGreen = true;
  hard.useMetallnessFromMetallicTextureBlue = true;
  hard.metallic = 1;
  hard.roughness = 1;
  hard.albedoColor = new Color3(1.5, 1.5, 1.5); // brighter than in the studio: you have to see them coming
  hard.environmentIntensity = 1.4;
  hard.maxSimultaneousLights = 6;

  let cloth: PBRMaterial | null = null;
  if (kind !== "drone") {
    cloth = new PBRMaterial(`robot ${kind} cloth`, scene);
    cloth.albedoTexture = picture("cloth", "col", true, 1024);
    cloth.bumpTexture = picture("cloth", "nrm", false, 1024);
    cloth.invertNormalMapY = false; // these pictures count down
    cloth.emissiveTexture = picture("cloth", "glo", true, 1024); // where the thread shines; in which color is up to each robot
    cloth.metallic = 0;
    cloth.roughness = 0.62;
    cloth.backFaceCulling = false; // you can look into a torn sleeve
    cloth.twoSidedLighting = true;
    cloth.albedoColor = new Color3(1.35, 1.35, 1.35);
    cloth.environmentIntensity = 1.2;
    cloth.maxSimultaneousLights = 6;
  }
  let field: PBRMaterial | null = null;
  if (kind === "shield") {
    field = new PBRMaterial("robot shield field", scene);
    field.albedoColor = new Color3(0.08, 0.28, 0.6);
    field.emissiveColor = new Color3(0.02, 0.1, 0.22);
    field.metallic = 0;
    field.roughness = 0.12;
    field.alpha = 0.15;
    field.backFaceCulling = false;
    field.maxSimultaneousLights = 2;
  }
  const holo = new StandardMaterial(`robot ${kind} hologram`, scene);
  holo.disableLighting = true;
  holo.diffuseColor = Color3.Black();
  holo.specularColor = Color3.Black();
  const light = picture("holo", "col", true, 512);
  if (light) light.level = 1.8;
  holo.emissiveTexture = light;
  holo.alphaMode = 1; // light adds up
  holo.alpha = 0.999; // …which only see-through things do
  holo.backFaceCulling = false;
  holo.disableDepthWrite = true;
  return { hard, cloth, field, holo };
}

/** The same paint with a color of its own. Babylon would copy the pictures too, and the copies stay empty. */
function another(m: PBRMaterial): PBRMaterial {
  const pictures = ["albedoTexture", "bumpTexture", "emissiveTexture", "metallicTexture"] as const;
  const were = pictures.map((p) => m[p]);
  for (const p of pictures) m[p] = null;
  const copy = m.clone(`${m.name} own`) as PBRMaterial;
  pictures.forEach((p, i) => (m[p] = copy[p] = were[i]));
  return copy;
}

export interface RobotNews {
  isShown: boolean;
  /** 0..1 */
  health: number;
  isStaggered: boolean;
}

/** The new body over one robot. */
export class RealRobot {
  /** Everything solid, for the white flash of a hit. */
  readonly body: { mesh: Mesh; paint: Material }[] = [];
  /** What shots can touch, and where the eyes are. */
  readonly hits: Mesh[] = [];
  readonly eyes: Mesh | null;
  /** False while the graphics card still learns how to draw it: the old body stays until then. */
  isShown = false;
  private isReady = false;
  private readonly all: Mesh[] = [];
  private readonly skeleton: Skeleton;
  private readonly own: Material[] = [];
  private readonly neon: StandardMaterial;
  private readonly light: RobotLight;
  private cloth: PBRMaterial | null = null;
  private time = Math.random() * 10;
  private power = 1;
  private holo: Mesh | null = null;

  static dress(kind: RealRobotKind, isChair: boolean, root: TransformNode, bones: Map<string, TransformNode>, eye: Material, scene: Scene, shadows: ShadowGenerator, glow: GlowLayer): RealRobot | null {
    const kit = home === scene ? kits.get(kind) : undefined;
    return kit ? new RealRobot(kit, ROBOT_LIGHT[isChair ? "chair" : kind], root, bones, eye, scene, shadows, glow) : null;
  }

  private constructor(private readonly kit: Kit, light: RobotLight, root: TransformNode, parts: Map<string, TransformNode>, eye: Material, scene: Scene, private readonly shadows: ShadowGenerator, private readonly glow: GlowLayer) {
    this.light = light;
    this.skeleton = new Skeleton("real robot", "", scene);
    const made = new Map<string, Bone>();
    for (const b of kit.bones) {
      const up = kit.bones.find((x) => x.name === b.parent);
      const at = up ? b.at.map((v, i) => v - up.at[i]) : b.at;
      const bone = new Bone(b.name, this.skeleton, made.get(b.parent ?? "") ?? null, Matrix.Translation(at[0], at[1], at[2]));
      const part = parts.get(b.name);
      if (part) bone.linkTransformNode(part);
      made.set(b.name, bone);
    }
    this.neon = this.shine("neon", light.neon, scene);
    const hot = this.shine("hot", light.hot, scene);
    if (kit.mats.cloth) {
      this.cloth = another(kit.mats.cloth);
      this.cloth.emissiveColor = light.neon.scale(light.thread);
      if (light.dye) this.cloth.albedoColor = light.dye;
      this.own.push(this.cloth);
    }
    const paints: Record<Part, Material | null> = { hard: kit.mats.hard, cloth: this.cloth, neon: this.neon, hot, eye, field: kit.mats.field, holo: kit.mats.holo };
    for (const [name, source] of kit.parts) {
      const paint = paints[name];
      if (!paint) continue;
      const m = source.clone(`${source.name} copy`, root, true);
      m.skeleton = this.skeleton;
      m.sideOrientation = 0; // the old model counts its corners the other way around, and so do we
      m.material = paint;
      m.setEnabled(true);
      m.isVisible = false;
      m.alwaysSelectAsActiveMesh = true; // it leans and jumps out of the box it was made in
      m.metadata = { dark: true };
      this.all.push(m);
      if (name === "hard" || name === "cloth") {
        m.receiveShadows = true;
        shadows.addShadowCaster(m, false);
        this.body.push({ mesh: m, paint });
      }
      if (name !== "eye" && name !== "neon" && name !== "hot") glow.addExcludedMesh(m);
      if (name === "holo") this.holo = m;
    }
    let eyes: Mesh | null = null;
    for (const [name, source] of kit.hits) {
      const on = parts.get(name === "eye" ? (parts.has("head") ? "head" : "body") : name);
      if (!on) continue;
      const m = source.clone(`${source.name} copy`, on, true);
      m.isVisible = false;
      m.setEnabled(true);
      if (name === "eye") {
        eyes = m;
        const bone = kit.bones.find((b) => b.name === on.name || (b.name === "head" && parts.has("head")));
        const base = kit.bones.find((b) => b.name === (parts.has("head") ? "head" : "body")) ?? bone;
        if (base) m.position.set(-base.at[0], -base.at[1], -base.at[2]); // the eyes were measured from the floor
      } else this.hits.push(m);
    }
    this.eyes = eyes;
  }

  private shine(name: string, color: Color3, scene: Scene): StandardMaterial {
    const m = new StandardMaterial(`robot ${name}`, scene);
    m.disableLighting = true;
    m.diffuseColor = Color3.Black();
    m.specularColor = Color3.Black();
    m.emissiveColor = color.clone();
    this.own.push(m);
    return m;
  }

  /** Another suit: bounties like theirs loud. */
  dye(color: Color3): void {
    if (this.cloth) {
      const bare = this.kit.bare();
      if (bare) this.cloth.albedoTexture = bare;
      this.cloth.albedoColor = color.scale(1.25);
      return;
    }
    const shell = this.body[0];
    if (!shell) return;
    const paint = another(this.kit.mats.hard);
    paint.albedoColor = color.scale(2.4); // it is nearly black without
    this.own.push(paint);
    shell.paint = paint;
    shell.mesh.material = paint;
  }

  update(dt: number, news: RobotNews): void {
    this.isReady ||= this.all.every((m) => m.isReady(true));
    const show = news.isShown && this.isReady;
    if (show !== this.isShown) {
      this.isShown = show;
      for (const m of this.all) m.isVisible = show;
    }
    if (!this.isShown) return;
    // Hurt, its lights go bad. Stunned, they go out.
    this.time += dt;
    const t = this.time;
    const bad = Math.max(0, 1 - news.health / 0.45);
    const flicker = Math.sin(t * 31) * Math.sin(t * 7.3) * Math.sin(t * 2.1) > 0.55 - bad * 0.55 ? 0.15 : 1;
    const goal = news.isStaggered ? 0.12 : bad > 0 ? flicker : 1;
    this.power += (goal - this.power) * (1 - Math.exp(-30 * dt));
    this.light.neon.scaleToRef(this.power, this.neon.emissiveColor);
    if (this.cloth) this.light.neon.scaleToRef(this.power * this.light.thread, this.cloth.emissiveColor);
    if (this.holo) this.holo.isVisible = this.power > 0.5;
  }

  /** Lets the graphics card practice, far from everybody, so that nobody waits when they come. */
  static async rehearse(scene: Scene, shadows: ShadowGenerator, glow: GlowLayer): Promise<void> {
    const eye = new StandardMaterial("rehearsal eye", scene);
    eye.disableLighting = true;
    for (const kind of kits.keys()) {
      const root = new TransformNode("rehearsal", scene);
      root.position.y = -200;
      const robot = RealRobot.dress(kind, false, root, new Map(), eye, scene, shadows, glow);
      for (let i = 0; i < 100 && robot && !robot.all.every((m) => m.isDisposed() || m.isReady(true)); i++) await new Promise((go) => setTimeout(go, 200));
      if (scene.isDisposed) return;
      robot?.dispose();
      root.dispose();
    }
    eye.dispose();
  }

  dispose(): void {
    for (const m of this.all) {
      this.shadows.removeShadowCaster(m);
      this.glow.removeExcludedMesh(m);
      m.dispose();
    }
    for (const m of [...this.hits, this.eyes]) m?.dispose();
    this.skeleton.dispose();
    for (const m of this.own) m.dispose(false, false);
  }
}
