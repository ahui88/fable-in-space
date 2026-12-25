// ─────────────────────────────────────────────────────────────────────────────
// PEOPLE MODELS — turns a look (config/looks.ts) into a person.
//
// Loaded once: a man, a woman, all hairstyles, all animations. For each person we copy
// a body, throw away the hairstyles they don't have, push the body into their build
// and age, and paint their skin and clothes. A map of the body says which spot is
// shirt, trousers, gloves... so an outfit is only a handful of colors.
// ─────────────────────────────────────────────────────────────────────────────

import manUrl from "../assets/people/man.glb?url";
import womanUrl from "../assets/people/woman.glb?url";
import manSkin from "../assets/people/man-skin.webp?url";
import womanSkin from "../assets/people/woman-skin.webp?url";
import manRegions from "../assets/people/man-regions.png?url";
import womanRegions from "../assets/people/woman-regions.png?url";
import type { Look, Scar } from "../config/looks";
import { Color3, DynamicTexture, Mesh, Quaternion, StandardMaterial, TransformNode, Vector3, type Scene, type ShadowGenerator } from "../core/babylon";
import { LoadAssetContainerAsync, PBRMaterial, VertexBuffer, type AbstractMesh, type AssetContainer } from "../core/babylonModels";
import { dataUrlBytes, urlOrBytes } from "../core/dataUrl";
import { reshape, SHAPES, shapeWeights, type BoneInfo, type Region } from "./bodyShape";
import { readClip, type Clip } from "./clips";
import { sculpt } from "./face";
import { CUTS, cutGarment, type CutName } from "./garment";
import { drawMarks, type SkinMarks } from "./skinMarks";
import { buildParts, extraShapes, isAlongBone, scarShapes } from "./parts";

const HAIR_MESH = { parted: "Hair_SimpleParted", buzzed: "Hair_Buzzed", long: "Hair_Long", buns: "Hair_Buns", bald: "" } as const;
const REGIONS: [string, Region][] = [
  ["head", "head"], ["neck", "neck"], ["spine", "torso"], ["pelvis", "torso"], ["clavicle", "torso"],
  ["upperarm", "arm"], ["lowerarm", "arm"], ["hand", "hand"], ["index", "hand"], ["middle", "hand"], ["ring", "hand"], ["pinky", "hand"], ["thumb", "hand"],
  ["thigh", "leg"], ["calf", "leg"], ["foot", "foot"], ["ball", "foot"],
];
/** Pixels in the body's picture. */
const SIZE = 1024;
/** The woman's face sits a little lower. Hats and glasses follow. */
const WOMAN_HEAD = new Vector3(0, -0.043, -0.007);

type Body = Look["body"];

/** A body that is ready to be posed. Bones by name. */
export interface Person {
  /** Feet at the origin, looking along +z, in meters. */
  root: TransformNode;
  bones: TransformNode[];
  meshes: AbstractMesh[];
  look: Look;
  addScar(scar: Scar): void;
  /** Hang something on this person, like a purchase. */
  wear(look: Look): Mesh[];
  remove(part: Mesh): void;
  /** Another body, face, or clothes. Takes a moment (about a tenth of a second), so not every frame. */
  restyle(look: Look, marks?: MarkStrength): void;
  /** Hang a mesh of your own on a bone. Its place is measured on a standing model, like everything people wear. */
  attach(mesh: Mesh, bone: string): void;
}

/** How strongly each kind of line shows, 0..1, and the color of the glowing ones. */
export interface MarkStrength {
  power: number;
  veins: number;
  wrinkles: number;
  glow: string;
}

export class PeopleModels {
  readonly clips = new Map<string, Clip>();
  private containers!: Record<Body, AssetContainer>;
  private pictures!: Record<Body, { skin: Uint8ClampedArray; average: [number, number, number]; regions: Uint8ClampedArray }>;
  private partMat: StandardMaterial;

  private constructor(private readonly scene: Scene, private readonly shadows: ShadowGenerator) {
    this.partMat = new StandardMaterial("parts", scene);
    this.partMat.specularColor = new Color3(0.12, 0.12, 0.12);
    this.partMat.emissiveColor = new Color3(0.07, 0.07, 0.08);
  }

  static async load(scene: Scene, shadows: ShadowGenerator): Promise<PeopleModels> {
    const p = new PeopleModels(scene, shadows);
    const open = (url: string) => LoadAssetContainerAsync(urlOrBytes(url), scene, { pluginExtension: ".glb" });
    const [man, woman, mSkin, wSkin, mRegions, wRegions] = await Promise.all([
      open(manUrl), open(womanUrl), pixels(manSkin), pixels(womanSkin), pixels(manRegions), pixels(womanRegions),
    ]);
    p.containers = { man, woman };
    p.pictures = {
      man: { skin: mSkin, average: average(mSkin, mRegions), regions: mRegions },
      woman: { skin: wSkin, average: average(wSkin, wRegions), regions: wRegions },
    };
    for (const g of [...man.animationGroups]) {
      p.clips.set(g.name, readClip(g));
      g.dispose();
    }
    man.animationGroups.length = 0;
    p.marksOf("man"); // half a second of work: better now than when the hero first changes
    return p;
  }

  create(look: Look, name: string): Person {
    const { scene } = this;
    const copy = this.containers[look.body].instantiateModelsToScene((n) => n, true, { doNotInstantiate: true });
    const holder = copy.rootNodes[0] as TransformNode;
    const root = new TransformNode(name, scene);
    holder.parent = root;
    const wanted = new Set(["Body", "Eyes", "Eyebrows", HAIR_MESH[look.hair], look.beard ? "Hair_Beard" : ""]);
    const meshes: AbstractMesh[] = [];
    const bones: TransformNode[] = [];
    for (const n of holder.getDescendants(false) as TransformNode[]) {
      if (!(n instanceof Mesh)) {
        if (n.getChildMeshes(false).length === 0 || n.name === "root") bones.push(n);
        continue;
      }
      if (n.getTotalVertices() === 0) continue;
      // A mesh made of several pieces calls them name_primitive0, 1...
      if (!wanted.has(n.name.replace(/_primitive\d+$/, ""))) n.dispose();
      else meshes.push(n);
    }
    // Everything is shaped from the original body, or a second change would start from the first.
    const originals = new Map<Mesh, Float32Array>();
    for (const m of meshes as Mesh[]) {
      m.isPickable = false;
      m.alwaysSelectAsActiveMesh = true; // its box doesn't follow the bones, so Babylon could think it's off screen
      m.makeGeometryUnique();
      m.metadata = { dark: true }; // their hint of self-light is no lamp
      originals.set(m, Float32Array.from(m.getVerticesData(VertexBuffer.PositionKind) as ArrayLike<number>));
      this.shadows.addShadowCaster(m);
    }
    let clothes: Mesh[] = [];
    const skin = (meshes as Mesh[]).find((m) => m.name === "Body") as Mesh;
    const fitted: Fitted[] = [];
    const fit = (parts: Fitted[]) => {
      const now = skin.getVerticesData(VertexBuffer.PositionKind) as ArrayLike<number>;
      for (const p of parts) fitPart(p, originals.get(skin) as Float32Array, now, shapeWeights(person.look.build, 0).bulky);
    };
    const hang = (shapes: Parameters<typeof buildParts>[1]): Mesh[] => {
      const added = this.hang(person, shapes);
      const parts = added.map((mesh): Fitted => ({ mesh, original: Float32Array.from(mesh.getVerticesData(VertexBuffer.PositionKind) as ArrayLike<number>) }));
      fitted.push(...parts);
      fit(parts);
      return added;
    };
    const person: Person = {
      root, bones, meshes, look,
      addScar: (scar) => void hang(scarShapes(scar)),
      wear: (l) => hang(extraShapes(l)),
      remove: (part) => {
        this.shadows.removeShadowCaster(part);
        meshes.splice(meshes.indexOf(part), 1);
        fitted.splice(fitted.findIndex((p) => p.mesh === part), 1);
        part.dispose();
      },
      attach: (mesh, bone) => this.inRestPose(person, () => {
        mesh.parent = root;
        this.fasten(person, mesh, bone);
      }),
      restyle: (next, marks) => {
        person.look = next;
        const weights = shapeWeights(next.build, next.age);
        for (const [m, original] of originals) {
          m.setVerticesData(VertexBuffer.PositionKind, shaped(m, original, next), false);
          this.paint(m, next, name, marks);
        }
        for (const old of clothes) {
          this.shadows.removeShadowCaster(old);
          meshes.splice(meshes.indexOf(old), 1);
          old.dispose();
        }
        clothes = this.dress(meshes.find((m) => m.name === "Body") as Mesh, next, name);
        for (const m of clothes) m.metadata = { dark: true };
        meshes.push(...clothes);
        fit(fitted);
        root.scaling.setAll((1 - 0.04 * weights.old + 0.03 * weights.bulky) * (next.tall ?? 1));
      },
    };
    person.restyle(look);
    this.hang(person, extraShapes(look));
    return person;
  }

  /** Places are measured on a model standing with its arms out, so take the pose off for a moment. */
  private inRestPose(person: Person, work: () => void): void {
    const rest = restPose(this.containers[person.look.body]);
    const now = person.bones.map((b) => ({ turn: b.rotationQuaternion?.clone() ?? null, place: b.position.clone() }));
    for (const b of person.bones) {
      const r = rest.get(b.name);
      if (r) {
        b.rotationQuaternion = r.turn.clone();
        b.position.copyFrom(r.place);
      }
    }
    work();
    person.bones.forEach((b, i) => {
      if (now[i].turn) b.rotationQuaternion = now[i].turn;
      b.position.copyFrom(now[i].place);
    });
  }

  private fasten(person: Person, mesh: Mesh, bone: string): void {
    const node = person.bones.find((b) => b.name === bone);
    if (!node) throw new Error(`No bone called "${bone}"`);
    mesh.isPickable = false;
    if (isAlongBone(bone)) mesh.parent = node;
    else {
      mesh.computeWorldMatrix(true);
      node.computeWorldMatrix(true);
      mesh.setParent(node);
    }
  }

  /** Attach shapes to bones, in the pose the model was made in. */
  private hang(person: Person, shapes: Parameters<typeof buildParts>[1]): Mesh[] {
    const hung: Mesh[] = [];
    this.inRestPose(person, () => {
      for (const { bone, mesh } of buildParts(this.scene, shapes)) {
        mesh.material = this.partMat;
        mesh.name = `${person.root.name} ${bone} part`;
        mesh.metadata = { dark: true };
        if (!isAlongBone(bone)) {
          mesh.parent = person.root;
          if (person.look.body === "woman" && /^(Head|neck)/.test(bone)) mesh.position.addInPlace(WOMAN_HEAD);
          else if (person.look.body === "woman") mesh.position.y -= 0.03;
        }
        this.fasten(person, mesh, bone);
        this.shadows.addShadowCaster(mesh);
        person.meshes.push(mesh);
        hung.push(mesh);
      }
    });
    return hung;
  }

  private paint(m: Mesh, look: Look, name: string, marks?: MarkStrength): void {
    const mat = m.material;
    if (!(mat instanceof PBRMaterial)) return;
    mat.directIntensity = 0.8; // white clothes in full sun would lose all their shape
    if (m.name.startsWith("Body")) {
      mat.albedoTexture?.dispose();
      if (mat.emissiveTexture !== mat.albedoTexture) mat.emissiveTexture?.dispose();
      mat.albedoTexture = this.outfit(look, name, marks);
      mat.emissiveTexture = mat.albedoTexture;
      mat.emissiveColor = new Color3(0.07, 0.07, 0.07); // nobody disappears into shadow
      const shines = marks && marks.power + marks.veins > 0.01;
      if (shines) {
        const glow = this.shine(look, marks, name);
        mat.emissiveTexture = glow;
        mat.emissiveColor = Color3.White();
      }
      m.metadata = { dark: !shines };
    } else if (m.name.startsWith("Hair") || m.name.startsWith("Eyebrows")) {
      if (m.name.startsWith("Hair_Beard")) m.setEnabled(look.beard === true);
      const c = Color3.FromHexString(look.hairColor);
      mat.albedoColor = c.toLinearSpace();
      mat.emissiveColor = mat.albedoColor.scale(0.1);
    }
  }

  /** The skin picture, with the clothes painted on. */
  private marks = new Map<Body, SkinMarks>();
  private marksOf(body: Body): SkinMarks {
    let m = this.marks.get(body);
    if (!m) {
      const mesh = this.containers[body].meshes.find((x) => x.name === "Body") as Mesh;
      const get = (kind: string) => mesh.getVerticesData(kind) as ArrayLike<number>;
      this.marks.set(body, (m = drawMarks({ positions: get(VertexBuffer.PositionKind), uvs: get(VertexBuffer.UVKind), indices: mesh.getIndices() as ArrayLike<number> }, SIZE)));
    }
    return m;
  }

  /** What shines by itself: lines of power, and what's in the veins. Everything else black. */
  private shine(look: Look, marks: MarkStrength, name: string): DynamicTexture {
    const { power, veins } = this.marksOf(look.body);
    const tex = new DynamicTexture(`${name} shine`, SIZE, this.scene, true);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    const image = ctx.createImageData(SIZE, SIZE);
    const color = [1, 3, 5].map((i) => parseInt(marks.glow.slice(i, i + 2), 16));
    for (let i = 0; i < SIZE * SIZE; i++) {
      const s = Math.min(1, (power[i] / 255) * marks.power + (veins[i] / 255) * marks.veins * 0.5);
      for (let k = 0; k < 3; k++) image.data[i * 4 + k] = color[k] * s;
      image.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    tex.update(false);
    return tex;
  }

  private outfit(look: Look, name: string, marks?: MarkStrength): DynamicTexture {
    const { skin, average: usual, regions } = this.pictures[look.body];
    const tex = new DynamicTexture(`${name} outfit`, SIZE, this.scene, true);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    const image = ctx.createImageData(SIZE, SIZE);
    const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const tone = rgb(look.skin);
    const cloth: (number[] | null)[] = [
      null, rgb(look.shirt), rgb(look.trousers), look.gloves ? rgb(look.gloves) : null, rgb(look.boots), rgb(look.trim),
      look.sleeves === null ? null : rgb(look.sleeves ?? look.shirt),
    ];
    const { shaven } = look.face ?? {};
    const ink = marks ? rgb(marks.glow) : [0, 0, 0];
    const lines = marks && marks.power + marks.veins + marks.wrinkles > 0 ? this.marksOf(look.body) : null;
    for (let i = 0; i < SIZE * SIZE; i++) {
      const [x, y] = [i % SIZE, Math.floor(i / SIZE)];
      // Stubble is the part around the mouth where the skin turns bluish.
      const redness = skin[i * 4] / usual[0] / (skin[i * 4 + 2] / usual[2]);
      const stubble = shaven && x < 370 && y > 205 && y < 360 ? 0.85 * Math.min(1, Math.max(0, (1.12 - redness) / 0.1)) * Math.min(1, (y - 205) / 25) : 0;
      const color = cloth[Math.round(regions[i * 4] / 40)];
      const dark = lines && marks ? 1 - 0.75 * (lines.veins[i] / 255) * marks.veins - 0.38 * (lines.wrinkles[i] / 255) * marks.wrinkles : 1;
      // Light alone can't be seen on a white suit, so the lines are also colored in.
      const drawn = lines && marks ? 0.8 * (lines.power[i] / 255) * marks.power : 0;
      for (let k = 0; k < 3; k++) {
        const s = (skin[i * 4 + k] / usual[k]) * (1 - stubble) + stubble;
        // Skin keeps its shading, blush and lips around the chosen tone. Cloth keeps a hint of the folds.
        const plain = color ? color[k] * (0.86 + 0.14 * Math.min(1.3, s)) * dark : tone[k] * s * dark;
        image.data[i * 4 + k] = plain + (ink[k] * 0.75 - plain) * drawn;
      }
      image.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    tex.update(false); // these pictures count from the top
    tex.anisotropicFilteringLevel = 4;
    return tex;
  }

  /** Loose clothes over the painted ones. */
  private dress(body: Mesh, look: Look, name: string): Mesh[] {
    const get = (kind: string) => body.getVerticesData(kind) as ArrayLike<number>;
    const [who, how] = influences(body);
    const data = { positions: get(VertexBuffer.PositionKind), normals: get(VertexBuffer.NormalKind), indices: body.getIndices() as ArrayLike<number>, influences: who, weights: how, boneNames: (body.skeleton?.bones ?? []).map((b) => b.name) };
    const make = (cut: CutName, color: string): Mesh => {
      const g = cutGarment(data, CUTS[cut]);
      const m = new Mesh(`${name} ${cut}`, this.scene);
      m.setVerticesData(VertexBuffer.PositionKind, g.positions);
      m.setVerticesData(VertexBuffer.NormalKind, g.normals);
      m.setVerticesData(VertexBuffer.MatricesIndicesKind, g.influences);
      m.setVerticesData(VertexBuffer.MatricesWeightsKind, g.weights);
      m.setIndices(g.indices);
      m.skeleton = body.skeleton;
      m.parent = body.parent;
      m.position.copyFrom(body.position);
      m.rotationQuaternion = body.rotationQuaternion?.clone() ?? null;
      m.isPickable = false;
      m.alwaysSelectAsActiveMesh = true;
      m.material = this.cloth(color, body.material as PBRMaterial);
      this.shadows.addShadowCaster(m);
      return m;
    };
    const wear: Mesh[] = [make("boots", look.boots)];
    if (look.loose) wear.push(make("trousers", look.trousers), make(look.sleeves === null ? "shirt" : "longShirt", look.shirt));
    if (look.jacket) wear.push(make(look.jacket.sleeves ? "jacket" : "vest", look.jacket.color));
    if (look.extras.includes("cummerbund")) wear.push(make("sash", "#24222d"));
    if (look.extras.includes("apron")) wear.push(make("apron", "#e9e2d0"));
    return wear;
  }

  private cloths = new Map<string, PBRMaterial>();
  private cloth(color: string, twin: PBRMaterial): PBRMaterial {
    let mat = this.cloths.get(color);
    if (!mat) {
      mat = new PBRMaterial(`cloth ${color}`, this.scene);
      mat.albedoColor = Color3.FromHexString(color).toLinearSpace();
      mat.emissiveColor = mat.albedoColor.scale(0.09);
      mat.metallic = 0;
      mat.roughness = 0.9;
      mat.directIntensity = 0.8;
      mat.backFaceCulling = false;
      mat.sideOrientation = twin.sideOrientation;
      this.cloths.set(color, mat);
    }
    return mat;
  }
}

/** Something worn that moves along when the body under it changes. */
interface Fitted {
  mesh: Mesh;
  original: Float32Array;
  /** For each of its corners: the closest spot on the body, or -1 for corners that stay. */
  spots?: Int32Array;
}

function fitPart(p: Fitted, before: Float32Array, now: ArrayLike<number>, bulky: number): void {
  const { mesh, original } = p;
  const bone = mesh.name.split(" ").at(-2) ?? "";
  if (/^(lowerarm|upperarm)/.test(bone)) {
    mesh.scaling.x = mesh.scaling.z = 1 + 0.36 * bulky; // around the bone, not along it
    return;
  }
  if (!/^(spine|neck)/.test(bone)) return;
  p.spots ??= Int32Array.from({ length: original.length / 3 }, (_, i) => {
    const [x, y, z] = original.subarray(i * 3, i * 3 + 3);
    if (z < 0.03) return -1; // what hangs on the back stays in shape
    let [best, nearest] = [-1, Infinity];
    for (let v = 0; v < before.length; v += 3) {
      const d = (before[v] - x) ** 2 + (before[v + 1] - y) ** 2 + (before[v + 2] - z) ** 2;
      if (d < nearest) [best, nearest] = [v, d];
    }
    return best;
  });
  const out = Float32Array.from(original);
  p.spots.forEach((v, i) => {
    if (v >= 0) out[i * 3 + 2] += now[v + 2] - before[v + 2]; // forward and back is what matters
  });
  mesh.setVerticesData(VertexBuffer.PositionKind, out, true);
}

/** A mesh of this body, in the build, age and face of a look. */
function shaped(m: Mesh, at: Float32Array, look: Look): Float32Array {
  const weights = shapeWeights(look.build, look.age);
  const lines = boneLines(m);
  const [who, how] = influences(m);
  const out = Float32Array.from(at);
  for (const shape of Object.keys(SHAPES) as (keyof typeof SHAPES)[]) {
    if (weights[shape] === 0) continue;
    const to = reshape(at, who, how, lines, SHAPES[shape]);
    for (let i = 0; i < out.length; i++) out[i] += (to[i] - at[i]) * weights[shape];
  }
  return look.face ? sculpt(out, look.face, look.body === "woman" ? 0.04 : 0, m.name.startsWith("Eyebrows")) : out;
}

function influences(m: Mesh): [ArrayLike<number>, ArrayLike<number>] {
  return [m.getVerticesData(VertexBuffer.MatricesIndicesKind) as ArrayLike<number>, m.getVerticesData(VertexBuffer.MatricesWeightsKind) as ArrayLike<number>];
}

/** For every bone: which body part it is, and the line it follows in the rest pose. */
function boneLines(m: Mesh): BoneInfo[] {
  const bones = m.skeleton?.bones ?? [];
  const joints = bones.map((b) => {
    const p = b.getAbsoluteInverseBindMatrix().clone().invert().getTranslation();
    return [p.x, p.y, p.z] as const;
  });
  return bones.map((b, i) => {
    const next = b.children[0];
    const parent = b.getParent();
    const region = REGIONS.find(([start]) => b.name.toLowerCase().startsWith(start))?.[1] ?? null;
    const start = joints[i];
    let end = next ? joints[bones.indexOf(next)] : start;
    if (!next && parent) {
      const p = joints[bones.indexOf(parent)];
      end = [2 * start[0] - p[0], 2 * start[1] - p[1], 2 * start[2] - p[2]];
    }
    if (region === "torso") end = [start[0], start[1] + 1, start[2]];
    return { region, start, end };
  });
}

const restPoses = new WeakMap<AssetContainer, Map<string, { turn: Quaternion; place: Vector3 }>>();
function restPose(c: AssetContainer): Map<string, { turn: Quaternion; place: Vector3 }> {
  let pose = restPoses.get(c);
  if (!pose) {
    pose = new Map(c.transformNodes.map((n) => [n.name, { turn: n.rotationQuaternion?.clone() ?? Quaternion.FromEulerVector(n.rotation), place: n.position.clone() }]));
    restPoses.set(c, pose);
  }
  return pose;
}

async function pixels(url: string): Promise<Uint8ClampedArray> {
  const bytes = dataUrlBytes(url) ?? new Uint8Array(await (await fetch(url)).arrayBuffer());
  const image = await createImageBitmap(new Blob([bytes], { type: url.includes(".png") || url.startsWith("data:image/png") ? "image/png" : "image/webp" }), { colorSpaceConversion: "none" });
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
  ctx.drawImage(image, 0, 0);
  image.close();
  return ctx.getImageData(0, 0, SIZE, SIZE).data;
}

/** The usual color of the face: around it, we choose our own. */
function average(skin: Uint8ClampedArray, regions: Uint8ClampedArray): [number, number, number] {
  const sum = [0, 0, 0];
  let n = 0;
  for (let y = 80; y < 280; y += 2) {
    for (let x = 60; x < 330; x += 2) {
      const i = (y * SIZE + x) * 4;
      if (regions[i] !== 0) continue;
      for (let k = 0; k < 3; k++) sum[k] += skin[i + k];
      n++;
    }
  }
  return sum.map((s) => s / n) as [number, number, number];
}
