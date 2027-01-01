// ─────────────────────────────────────────────────────────────────────────────
// REAL ROBOTS — the lifelike robots: machines in photographed clothes, with neon and holograms.
//
// The game goes on moving its old robots, part by part (enemies/enemyPose.ts). Nobody sees those
// parts anymore. The new body has bones of its own, as long as it likes, and every frame they turn
// the way the old parts do. What a shot can hit is a rough shape of the new body per bone.
// Who plays whom: config/realRobotData.ts. Made in scripts/office-cast/ and scripts/real-robots/.
//
// The eyes stay the warning. Everything else that shines is one steady color that isn't yellow,
// red or purple, and never as bright.
// ─────────────────────────────────────────────────────────────────────────────

import { LOOKS, PLAYED_BY, VISITORS, type LookData, type RealLook } from "../config/realRobotData";
import type { PlaceId } from "../config/storyData";
import { Color3, Matrix, Mesh, MeshBuilder, StandardMaterial, type Texture, Vector3, type GlowLayer, type Scene, TransformNode, type ShadowGenerator } from "../core/babylon";
import { Bone, PBRMaterial, RawTexture, Skeleton, VertexData, type Material } from "../core/babylonModels";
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
  look: RealLook;
  bones: Head["bones"];
  parts: Map<Part, Mesh>;
  hits: Map<string, Mesh>;
  /** Other clothes in the same cut. "bare" has no color, for whoever brings his own. Loaded when somebody needs them. */
  other: (which: string) => Texture | null;
  mats: { hard: PBRMaterial; cloth: PBRMaterial | null; field: PBRMaterial | null; holo: StandardMaterial };
}

const kits = new Map<RealLook, Kit>();
let loading: Promise<void> | null = null;
let home: Scene | null = null;

/** What the graphics card practices with. */
let stage: { shadows: ShadowGenerator; glow: GlowLayer } | null = null;
const asked = new Map<RealLook, Promise<void>>();

/** Fetches the regular staff, one after another. Until somebody is here, the old robot stands in. */
export function loadRobots(scene: Scene, shadows: ShadowGenerator, glow: GlowLayer): Promise<void> {
  if (home !== scene) {
    home = scene;
    stage = { shadows, glow };
    kits.clear();
    asked.clear();
    loading = null;
    scene.onDisposeObservable.addOnce(() => kits.clear());
  }
  return (loading ??= (async () => {
    for (const look of new Set<RealLook>([...Object.values(PLAYED_BY), "intern"])) await call(look);
  })());
}

/** Fetches somebody who only comes for one fight. */
export function call(look: RealLook): Promise<void> {
  let coming = asked.get(look);
  if (!coming) {
    coming = fetchOne(look);
    asked.set(look, coming);
  }
  return coming;
}
/** Everybody you may meet in this place, once the regular staff is here. */
export function callVisitors(place: PlaceId): void {
  void loading?.then(async () => {
    for (const look of VISITORS[place] ?? []) await call(look);
  });
}

async function fetchOne(look: RealLook): Promise<void> {
  const scene = home;
  if (!scene || !stage) return;
  try {
    const kit = await read(look, scene);
    if (home !== scene || scene.isDisposed) return;
    kits.set(look, kit);
    await RealRobot.rehearse(look, scene, stage.shadows, stage.glow);
  } catch (e) {
    console.warn(`${look} couldn't come`, e);
  }
}

async function read(look: RealLook, scene: Scene): Promise<Kit> {
  const raw = await unpack(files[`../assets/real/robot-${look}.bin`]);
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
    const m = make(`real ${look} ${name}`, d);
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
    hits.set(name, make(`hit ${look} ${name}`, d));
  }
  const wardrobe = new Map<string, Texture | null>();
  const other = (which: string): Texture | null => {
    if (!wardrobe.has(which)) wardrobe.set(which, personPicture(`robot-${look}`, "cloth", which, scene, { light: 512, medium: 1024, full: 1024 }, true));
    return wardrobe.get(which) ?? null;
  };
  return { look, bones: head.bones, parts, hits, mats: materials(look, parts, scene), other };
}

function materials(look: RealLook, parts: Map<Part, Mesh>, scene: Scene): Kit["mats"] {
  const { picture: big, bright } = LOOKS[look];
  const picture = (part: string, what: string, isColor: boolean, most: number = big): Texture | null => {
    const size: Record<Graphics, number> = { light: 512, medium: Math.min(1024, most), full: most };
    return personPicture(`robot-${look}`, part, what, scene, size, isColor);
  };
  const hard = new PBRMaterial(`robot ${look} hard`, scene);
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
  hard.albedoColor = new Color3(bright, bright, bright); // brighter than in the studio: you have to see them coming
  hard.environmentIntensity = 1.4;
  hard.maxSimultaneousLights = 6;

  let cloth: PBRMaterial | null = null;
  if (parts.has("cloth")) {
    cloth = new PBRMaterial(`robot ${look} cloth`, scene);
    cloth.albedoTexture = picture("cloth", "col", true, 1024);
    cloth.bumpTexture = picture("cloth", "nrm", false, 1024);
    cloth.invertNormalMapY = false; // these pictures count down
    cloth.emissiveTexture = picture("cloth", "glo", true, 1024); // where the thread shines; in which color is up to each robot
    cloth.metallic = 0;
    cloth.roughness = 0.62;
    cloth.backFaceCulling = false; // you can look into a torn sleeve
    cloth.twoSidedLighting = true;
    cloth.albedoColor = Color3.White().scale(LOOKS[look].suit ?? 1.35);
    cloth.environmentIntensity = 1.2;
    cloth.maxSimultaneousLights = 6;
  }
  let field: PBRMaterial | null = null;
  if (parts.has("field")) {
    field = new PBRMaterial("robot shield field", scene);
    field.albedoColor = new Color3(0.08, 0.28, 0.6);
    field.emissiveColor = new Color3(0.02, 0.1, 0.22);
    field.metallic = 0;
    field.roughness = 0.12;
    field.alpha = 0.15;
    field.backFaceCulling = false;
    field.maxSimultaneousLights = 2;
  }
  const holo = new StandardMaterial(`robot ${look} hologram`, scene);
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

let haloOf: { scene: Scene; picture: RawTexture } | null = null;
/** Light in a lens: a soft spot with a streak across. The eyes still show through it. */
function halo(scene: Scene): RawTexture {
  if (haloOf?.scene === scene) return haloOf.picture;
  const [n, h] = [128, 64];
  const px = new Uint8Array(n * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < n; x++) {
    const [a, b] = [((x + 0.5) / n) * 2 - 1, ((y + 0.5) / h) * 2 - 1];
    const edge = Math.max(0, 1 - a * a) * Math.max(0, 1 - b * b);
    const spot = Math.exp(-(a * a * 7 + b * b * 5)) * 0.62;
    const streak = Math.exp(-((b / 0.1) ** 2)) * (1 - Math.abs(a)) ** 0.7;
    px.set([255, 255, 255, 255 * Math.min(1, spot + streak * 0.8) * Math.min(1, edge * 3)], (y * n + x) * 4);
  }
  const picture = RawTexture.CreateRGBATexture(px, n, h, scene, false, false, 2);
  picture.hasAlpha = true;
  haloOf = { scene, picture };
  return picture;
}

/** What a tortoise pulls in. */
const LIMBS = ["head", "arm_l", "arm_r", "leg_l", "leg_r"];

export interface RobotNews {
  isShown: boolean;
  /** 0..1 */
  health: number;
  isStaggered: boolean;
  /** The color of the eyes, and how close the blow is, 0..1. */
  eyes: Color3;
  warning: number;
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
  private readonly screen: StandardMaterial;
  /** Lies over the eyes, on this side of whatever he holds in front of them. */
  private readonly alarm: Mesh;
  private readonly alarmPaint: StandardMaterial;
  private readonly light: LookData;
  private readonly bones = new Map<string, TransformNode>();
  /** How much longer its legs are than the old robot's. */
  private legs = 1;
  private cloth: PBRMaterial | null = null;
  /** 0..1: arms, legs and head pulled in, like a tortoise. */
  tuck = 0;
  private time = Math.random() * 10;
  private power = 1;
  private holo: Mesh | null = null;

  static dress(look: RealLook, root: TransformNode, parts: Map<string, TransformNode>, rest: Map<string, Vector3>, eye: Material, scene: Scene, shadows: ShadowGenerator, glow: GlowLayer): RealRobot | null {
    const kit = home === scene ? kits.get(look) : undefined;
    if (!kit) void loading?.then(() => call(look));
    return kit ? new RealRobot(kit, root, parts, rest, eye, scene, shadows, glow) : null;
  }

  private constructor(private readonly kit: Kit, root: TransformNode, private readonly parts: Map<string, TransformNode>, private readonly rest: Map<string, Vector3>, eye: Material, scene: Scene, private readonly shadows: ShadowGenerator, private readonly glow: GlowLayer) {
    const light = (this.light = LOOKS[kit.look]);
    this.skeleton = new Skeleton("real robot", "", scene);
    const made = new Map<string, Bone>();
    for (const b of kit.bones) {
      const up = kit.bones.find((x) => x.name === b.parent);
      const [x, y, z] = up ? b.at.map((v, i) => v - up.at[i]) : b.at;
      const node = new TransformNode(`${b.name} (real)`, scene);
      node.parent = (up && this.bones.get(up.name)) ?? root;
      node.position.set(x, y, z);
      this.bones.set(b.name, node);
      const bone = new Bone(b.name, this.skeleton, made.get(b.parent ?? "") ?? null, Matrix.Translation(x, y, z));
      bone.linkTransformNode(node);
      made.set(b.name, bone);
    }
    const at = (name: string) => kit.bones.find((b) => b.name === name)?.at[1] ?? 0;
    const old = -(rest.get("shin_l")?.y ?? 0) - (rest.get("foot_l")?.y ?? 0);
    if (old > 0 && at("leg_l") > 0) this.legs = (at("leg_l") - at("foot_l")) / old;
    this.neon = this.shine("neon", light.neon, scene);
    this.screen = this.shine("screen", light.screen, scene);
    if (kit.mats.cloth) {
      this.cloth = another(kit.mats.cloth);
      this.cloth.emissiveColor = light.neon.scale(light.thread);
      this.own.push(this.cloth);
    }
    const paints: Record<Part, Material | null> = { hard: kit.mats.hard, cloth: this.cloth, neon: this.neon, hot: this.screen, eye, field: kit.mats.field, holo: kit.mats.holo };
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
      const bone = kit.bones.find((b) => b.name === (name === "eye" ? "head" : name)) ?? kit.bones[0];
      const m = source.clone(`${source.name} copy`, this.bones.get(bone.name) ?? root, true);
      m.isVisible = false;
      m.setEnabled(true);
      if (name === "eye") {
        eyes = m;
        m.position.set(-bone.at[0], -bone.at[1], -bone.at[2]); // the eyes were measured from the floor
      } else this.hits.push(m);
    }
    this.eyes = eyes;
    this.alarm = MeshBuilder.CreatePlane("robot warning", { width: light.warning[0], height: light.warning[1] }, scene);
    this.alarmPaint = this.shine("warning", Color3.Red(), scene);
    this.alarmPaint.opacityTexture = halo(scene);
    this.alarmPaint.disableDepthWrite = true;
    this.alarm.material = this.alarmPaint;
    this.alarm.billboardMode = 7;
    this.alarm.isPickable = false;
    this.alarm.isVisible = false;
    this.alarm.metadata = { dark: true };
    glow.addExcludedMesh(this.alarm);
  }

  /** Where a point of this part is now. Given as on the model: meters from the floor. */
  spot(part: string, x: number, y: number, z: number): Vector3 | null {
    const own = this.kit.bones.find((b) => b.name === part);
    const node = this.bones.get(part);
    if (!own || !node) return null;
    const line: TransformNode[] = [];
    for (let n: TransformNode | null = node; n; n = n.parent as TransformNode | null) line.unshift(n);
    for (const n of line) n.computeWorldMatrix(true);
    return Vector3.TransformCoordinates(new Vector3(x - own.at[0], y - own.at[1], z - own.at[2]), node.getWorldMatrix());
  }

  /** The new bones turn like the old parts. */
  private follow(): void {
    for (const [name, node] of this.bones) {
      const part = this.parts.get(name);
      if (!part) continue;
      node.rotation.copyFrom(part.rotation);
      const was = this.rest.get(name);
      const own = this.kit.bones.find((b) => b.name === name);
      if (was && own && !own.parent) node.position.y = own.at[1] + (part.position.y - was.y) * this.legs; // bobs, and goes down on its knees
    }
    for (const name of LIMBS) this.bones.get(name)?.scaling.setAll(1 - 0.85 * this.tuck);
    this.carry();
  }

  /** A cane stays upright and a pile of papers level, as long as the arm isn't busy hitting you. */
  private carry(): void {
    const body = this.parts.get("body")?.rotation;
    for (const [name, side] of [["cane", "r"], ["case", "l"], ["stack", "r"]] as const) {
      const node = this.bones.get(name);
      const [arm, fore] = [this.parts.get(`arm_${side}`)?.rotation, this.parts.get(`fore_${side}`)?.rotation];
      if (!node || !arm || !fore || !body) continue;
      const busy = name === "stack" ? 0 : Math.min(1, Math.max(0, (-arm.x - 0.45) / 0.6));
      node.rotation.set(-(arm.x + fore.x + body.x) * (1 - busy), 0, -arm.z * (1 - busy));
    }
  }

  /** The eyes are small and the desert is bright. So a warning is larger than the eye it comes from. */
  private warn({ eyes, warning }: RobotNews): void {
    const on = this.isShown && warning > 0 && this.eyes !== null;
    this.alarm.isVisible = on;
    const camera = this.alarm.getScene().activeCamera;
    if (!on || !this.eyes || !camera) return;
    this.eyes.computeWorldMatrix(true);
    const { centerWorld } = this.eyes.getBoundingInfo().boundingSphere;
    const size = Math.abs(this.eyes.absoluteScaling.y) || 1; // the model is mirrored
    const near: Vector3 = camera.globalPosition.subtract(centerWorld).normalize();
    this.alarm.position.copyFrom(centerWorld).addInPlace(near.scaleInPlace(0.62 * size));
    this.alarm.scaling.setAll(size * (0.7 + 0.3 * warning));
    eyes.scaleToRef(1.5, this.alarmPaint.emissiveColor);
    this.alarmPaint.alpha = Math.min(1, 0.45 + 0.55 * warning);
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
    if (this.light.keepsColors) return;
    if (this.cloth) {
      const bare = this.kit.other("bare");
      if (bare) this.cloth.albedoTexture = bare;
      this.cloth.albedoColor = color.scale(1.25);
      return;
    }
    const shell = this.body[0];
    if (!shell) return;
    const paint = another(this.kit.mats.hard);
    paint.albedoColor = Color3.Lerp(Color3.White(), color, 0.85).scale(1.35);
    this.own.push(paint);
    shell.paint = paint;
    shell.mesh.material = paint;
  }

  update(dt: number, news: RobotNews): void {
    // After a reset of the graphics card the pictures come back a moment later. The old body fills in.
    if (this.isReady && this.body.some(({ paint }) => (paint as PBRMaterial).albedoTexture?.isReady() === false)) this.isReady = false;
    this.isReady ||= this.all.every((m) => m.isReady(true));
    const show = news.isShown && this.isReady;
    if (show !== this.isShown) {
      this.isShown = show;
      for (const m of this.all) m.isVisible = show;
    }
    this.follow();
    this.warn(news);
    if (!this.isShown) return;
    // Hurt, its lights go bad. Stunned, they go out.
    this.time += dt;
    const t = this.time;
    const bad = Math.max(0, 1 - news.health / 0.45);
    const flicker = Math.sin(t * 31) * Math.sin(t * 7.3) * Math.sin(t * 2.1) > 0.55 - bad * 0.55 ? 0.15 : 1;
    const goal = news.isStaggered ? 0.12 : bad > 0 ? flicker : 1;
    this.power += (goal - this.power) * (1 - Math.exp(-30 * dt));
    this.light.neon.scaleToRef(this.power, this.neon.emissiveColor);
    this.light.screen.scaleToRef(this.power, this.screen.emissiveColor);
    if (this.cloth) this.light.neon.scaleToRef(this.power * this.light.thread, this.cloth.emissiveColor);
    if (this.holo) this.holo.isVisible = this.power > 0.5;
  }

  /** Lets the graphics card practice, far from everybody, so that nobody waits when they come. */
  static async rehearse(look: RealLook, scene: Scene, shadows: ShadowGenerator, glow: GlowLayer): Promise<void> {
    const eye = new StandardMaterial("rehearsal eye", scene);
    eye.disableLighting = true;
    const root = new TransformNode("rehearsal", scene);
    root.position.y = -200;
    const robot = RealRobot.dress(look, root, new Map(), new Map(), eye, scene, shadows, glow);
    for (let i = 0; i < 100 && robot && !robot.all.every((m) => m.isDisposed() || m.isReady(true)); i++) await new Promise((go) => setTimeout(go, 200));
    if (scene.isDisposed) return;
    robot?.dispose();
    root.dispose();
    eye.dispose();
  }

  dispose(): void {
    this.glow.removeExcludedMesh(this.alarm);
    this.alarm.dispose();
    for (const m of this.all) {
      this.shadows.removeShadowCaster(m);
      this.glow.removeExcludedMesh(m);
      m.dispose();
    }
    for (const m of [...this.hits, this.eyes, ...this.bones.values()]) m?.dispose();
    this.skeleton.dispose();
    for (const m of this.own) m.dispose(false, false);
  }
}
