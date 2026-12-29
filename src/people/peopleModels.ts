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
import manFace from "../assets/people/man-face.bin?url";
import womanFace from "../assets/people/woman-face.bin?url";
import womanSkin from "../assets/people/woman-skin.webp?url";
import manRegions from "../assets/people/man-regions.png?url";
import womanRegions from "../assets/people/woman-regions.png?url";
import suitParts from "../assets/people/suit-parts.png?url";
import suitFacts from "../assets/people/suit-facts.webp?url";
import suitRelief from "../assets/people/suit-relief.webp?url";
import type { Look, Scar } from "../config/looks";
import { Color3, type DynamicTexture, Matrix, Mesh, Quaternion, Texture, TransformNode, Vector3, type Scene, type ShadowGenerator } from "../core/babylon";
import { PaintedTexture } from "../look/painted";
import { LoadAssetContainerAsync, PBRMaterial, VertexBuffer, type BaseTexture, type AbstractMesh, type AssetContainer } from "../core/babylonModels";
import { dataUrlBytes, urlOrBytes } from "../core/dataUrl";
import { smallTexture } from "../look/squeeze/squeeze";
import { surface, type Kind } from "../look/surface";
import { mixColor } from "../story/transformation";
import { calmEyes, lifelike } from "./lifelike";
import { reshape, SHAPES, shapeWeights, type BoneInfo, type Region } from "./bodyShape";
import { readClip, type Clip } from "./clips";
import { sculpt } from "./face";
import { FaceRig } from "./faceRig";
import { cutLips, readFaceShapes, twin, type FaceShapes } from "./faceShapes";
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
/** The hero is closer than anyone else, and his suit has stitches. */
const SUIT_SIZE = 2048;
/** The parts of the suit that never change color, by number in suit-parts.png. */
const SUIT_FIXED: Record<number, string> = { 4: "#4a2f20", 5: "#d0a95c", 8: "#24365c", 9: "#ecd28a", 10: "#a9a6a0", 11: "#1c1c20" };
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
  /** Muscles, eyes and a jaw. Made the first time someone asks: nobody sees a face in a crowd. */
  face(): FaceRig;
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
  private partMat: PBRMaterial;
  private faces!: Record<Body, FaceShapes>;
  /** How dark the skin picture is where it folds into the mouth, 0..255. */
  private mouths!: Record<Body, Uint8Array>;
  private suit!: { parts: Uint8ClampedArray; facts: Uint8ClampedArray; look: Texture; relief: Texture };

  private constructor(readonly scene: Scene, readonly shadows: ShadowGenerator) {
    this.partMat = surface("parts", scene, { scale: 2.5 });
  }

  static async load(scene: Scene, shadows: ShadowGenerator): Promise<PeopleModels> {
    const p = new PeopleModels(scene, shadows);
    const open = (url: string) => LoadAssetContainerAsync(urlOrBytes(url), scene, { pluginExtension: ".glb" });
    const [man, woman, mSkin, wSkin, mRegions, wRegions] = await Promise.all([
      open(manUrl), open(womanUrl), pixels(manSkin), pixels(womanSkin), pixels(manRegions), pixels(womanRegions),
    ]);
    const [mFace, wFace] = await Promise.all([manFace, womanFace].map(async (url) => readFaceShapes(await bytesOf(url))));
    p.faces = { man: mFace, woman: wFace };
    openLips(man, mFace);
    openLips(woman, wFace);
    p.mouths = { man: paintMouth(man, mFace), woman: paintMouth(woman, wFace) };
    const [parts, facts] = await Promise.all([pixels(suitParts, SUIT_SIZE), pixels(suitFacts, SUIT_SIZE)]);
    const picture = (url: string) => {
      const t = smallTexture(url, scene, { flip: false });
      t.gammaSpace = false;
      t.anisotropicFilteringLevel = 8;
      return t;
    };
    p.suit = { parts, facts, look: picture(suitFacts), relief: picture(suitRelief) };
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

  /** Corners that were added to open the lips (for scripts/build-faces.py). */
  twins(body: Body): { count: number; low: number[] } {
    const { low } = this.faces[body];
    return { count: low.length, low };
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
        this.riding.delete(part);
        meshes.splice(meshes.indexOf(part), 1);
        fitted.splice(fitted.findIndex((p) => p.mesh === part), 1);
        part.dispose();
      },
      attach: (mesh, bone) => this.inRestPose(person, () => {
        mesh.parent = root;
        this.fasten(person, mesh, bone);
      }),
      face: () => this.rigOf(person),
      restyle: (wanted, marks) => {
        const next = lifelike(wanted);
        person.look = next;
        const weights = shapeWeights(next.build, next.age);
        for (const [m, original] of originals) {
          m.setVerticesData(VertexBuffer.PositionKind, shaped(m, original, next), this.rigs.has(person));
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
        this.rigs.get(person)?.rest();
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

  private rigs = new Map<Person, FaceRig>();
  /** Things on moving skin, and where they sit. */
  private riding = new WeakMap<AbstractMesh, Place>();

  private rigOf(person: Person): FaceRig {
    let rig = this.rigs.get(person);
    if (!rig) {
      const mesh = (name: string) => person.meshes.find((m) => m.name === name) as Mesh | undefined;
      const toHead = new Matrix();
      this.inRestPose(person, () => {
        const head = person.bones.find((b) => b.name === "Head") as TransformNode;
        head.computeWorldMatrix(true);
        person.root.computeWorldMatrix(true).multiplyToRef(Matrix.Invert(head.getWorldMatrix()), toHead);
      });
      rig = new FaceRig({
        skin: mesh("Body") as Mesh, eyes: mesh("Eyes") as Mesh, brows: mesh("Eyebrows") as Mesh, beard: mesh("Hair_Beard") ?? null, toHead,
        hang: (m) => person.attach(m, "Head"),
      }, this.faces[person.look.body], this.scene);
      for (const m of person.meshes) {
        const at = this.riding.get(m);
        if (at) rig.carry(m as Mesh, at);
      }
      this.rigs.set(person, rig);
      person.root.onDisposeObservable.addOnce(() => this.rigs.delete(person));
    }
    return rig;
  }

  /** Attach shapes to bones, in the pose the model was made in. */
  private hang(person: Person, shapes: Parameters<typeof buildParts>[1]): Mesh[] {
    const hung: Mesh[] = [];
    this.inRestPose(person, () => {
      for (const { bone, mesh, rides } of buildParts(this.scene, shapes)) {
        mesh.material = this.partMat;
        mesh.name = `${person.root.name} ${bone} part`;
        mesh.metadata = { dark: true };
        if (!isAlongBone(bone)) {
          mesh.parent = person.root;
          if (person.look.body === "woman" && /^(Head|neck)/.test(bone)) mesh.position.addInPlace(WOMAN_HEAD);
          else if (person.look.body === "woman") mesh.position.y -= 0.03;
        }
        this.fasten(person, mesh, bone);
        if (rides) {
          const [x, y, z] = rides;
          const low = person.look.body === "woman" ? WOMAN_HEAD : Vector3.Zero();
          this.riding.set(mesh, [x, y + low.y, z + low.z]);
          this.rigs.get(person)?.carry(mesh, this.riding.get(mesh) as Place);
        }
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
    mat.directIntensity = 0.92; // white clothes in full sun would lose all their shape
    if (m.name.startsWith("Body")) {
      mat.albedoTexture?.dispose();
      if (mat.emissiveTexture !== mat.albedoTexture) mat.emissiveTexture?.dispose();
      mat.albedoTexture = this.outfit(look, name, marks);
      mat.emissiveTexture = mat.albedoTexture;
      mat.emissiveColor = new Color3(0.025, 0.025, 0.025); // nobody disappears into shadow
      this.finish(mat, look.body, isSuit(look));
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
      mat.emissiveColor = mat.albedoColor.scale(0.03);
      mat.roughness = 0.52;
      mat.metallic = 0;
    } else if (m.name.startsWith("Eyes")) {
      mat.roughness = 0.12; // wet
      mat.metallic = 0;
    }
  }

  /** The body's own relief is muscles. The suit has its own: seams, ribs and pads. */
  private finish(mat: PBRMaterial, body: Body, suit: boolean): void {
    const original = this.containers[body].materials.find((m) => m.name === "Body");
    const muscles: BaseTexture | null = original instanceof PBRMaterial ? original.bumpTexture : null;
    // Every copied body brings a copy of this picture. One is enough for everybody.
    const own = mat.bumpTexture;
    if (own && own !== muscles && own !== this.suit.relief) own.dispose();
    mat.bumpTexture = suit ? this.suit.relief : muscles;
    mat.metallicTexture = suit ? this.suit.look : null;
    mat.useRoughnessFromMetallicTextureAlpha = false;
    mat.useRoughnessFromMetallicTextureGreen = suit;
    mat.useMetallnessFromMetallicTextureBlue = suit;
    mat.metallic = suit ? 1 : 0;
    mat.roughness = suit ? 1 : 0.56;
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
    const tex = new PaintedTexture(`${name} shine`, SIZE, this.scene, true);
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
    const suited = isSuit(look);
    const SIZE_ = suited ? SUIT_SIZE : SIZE;
    const zoom = SIZE_ / SIZE;
    const { skin, average: usual, regions } = this.pictures[look.body];
    const tex = new PaintedTexture(`${name} outfit`, SIZE_, this.scene, true);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    const image = ctx.createImageData(SIZE_, SIZE_);
    const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const tone = rgb(look.skin);
    const cloth: (number[] | null)[] = [
      null, rgb(look.shirt), rgb(look.trousers), look.gloves ? rgb(look.gloves) : null, rgb(look.boots), rgb(look.trim),
      look.sleeves === null ? null : rgb(look.sleeves ?? look.shirt),
    ];
    // The suit: its two main colors, stretch panels in a dark shade of the gear, and the bits that stay.
    const panel = mixColor(look.gloves ?? "#3e4456", "#20242e", 0.45);
    const parts: (number[] | null)[] = [null, cloth[1], rgb(panel), cloth[5], null, null, cloth[4], cloth[3] ?? cloth[4]];
    for (const [i, c] of Object.entries(SUIT_FIXED)) parts[Number(i)] = rgb(c);
    const { shaven } = look.face ?? {};
    const ink = marks ? rgb(marks.glow) : [0, 0, 0];
    const mouth = this.mouths[look.body];
    const lines = marks && marks.power + marks.veins + marks.wrinkles > 0 ? this.marksOf(look.body) : null;
    for (let j = 0; j < SIZE_ * SIZE_; j++) {
      const [x, y] = [Math.floor((j % SIZE_) / zoom), Math.floor(j / SIZE_ / zoom)];
      const i = y * SIZE + x;
      // Stubble is the part around the mouth where the skin turns bluish.
      const redness = skin[i * 4] / usual[0] / (skin[i * 4 + 2] / usual[2]);
      const stubble = shaven && x < 370 && y > 205 && y < 360 ? 0.85 * Math.min(1, Math.max(0, (1.12 - redness) / 0.1)) * Math.min(1, (y - 205) / 25) : 0;
      const color = suited ? parts[Math.round(this.suit.parts[j * 4] / 20)] : cloth[Math.round(regions[i * 4] / 40)];
      const stitched = suited ? this.suit.facts[j * 4] / 178.5 : 1;
      const spot = (SPECKLE[(y % 128) * 128 + (x % 128)] - 0.5) * 0.07;
      const dark = lines && marks ? 1 - 0.75 * (lines.veins[i] / 255) * marks.veins - 0.38 * (lines.wrinkles[i] / 255) * marks.wrinkles : 1;
      // Light alone can't be seen on a white suit, so the lines are also colored in.
      const inside = color ? 0 : mouth[i] / 255;
      const drawn = lines && marks ? 0.8 * (lines.power[i] / 255) * marks.power : 0;
      for (let k = 0; k < 3; k++) {
        const s = (skin[i * 4 + k] / usual[k]) * (1 - stubble) + stubble;
        // Skin keeps its shading, blush and lips around the chosen tone. Cloth keeps a hint of the folds.
        const plain = color ? color[k] * (suited ? stitched : 0.86 + 0.14 * Math.min(1.3, s)) * dark : tone[k] * s * dark * (1 + spot * (k === 0 ? 0.4 : 1));
        const shown = plain * (1 - inside * [0.82, 0.94, 0.93][k]);
        image.data[j * 4 + k] = shown + (ink[k] * 0.75 - shown) * drawn;
      }
      image.data[j * 4 + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    tex.update(false); // these pictures count from the top
    tex.anisotropicFilteringLevel = suited ? 8 : 4;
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
      m.material = this.cloth(color, body.material as PBRMaterial, cut === "boots" ? "leather" : SATIN.has(color) ? "metal" : "cloth");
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
  private cloth(color: string, twin: PBRMaterial, kind: Kind): PBRMaterial {
    const key = `${color} ${kind}`;
    let mat = this.cloths.get(key);
    if (!mat) {
      mat = surface(`cloth ${key}`, this.scene, { kind, scale: kind === "cloth" ? 2 : kind === "metal" ? 0.6 : 1.5 });
      mat.albedoColor = Color3.FromHexString(color);
      mat.emissiveColor = mat.albedoColor.toLinearSpace().scale(0.03);
      mat.directIntensity = 0.92;
      mat.backFaceCulling = false;
      mat.sideOrientation = twin.sideOrientation;
      this.cloths.set(key, mat);
    }
    return mat;
  }
}

type Place = [number, number, number];

const bytesOf = async (url: string): Promise<Uint8Array> => dataUrlBytes(url) ?? new Uint8Array(await (await fetch(url)).arrayBuffer());

/** The body in the file has its lips grown together. Cut them loose, once, before anyone is made from it. */
function openLips(c: AssetContainer, f: FaceShapes): void {
  const m = c.meshes.find((x) => x.name === "Body") as Mesh;
  if (m.getTotalVertices() !== f.vertices) throw new Error("The face shapes belong to another body: run scripts/build-faces.py");
  const kinds = m.getVerticesDataKinds().map((kind) => {
    const data = m.getVerticesData(kind) as ArrayLike<number>;
    return [kind, twin(data, data.length / f.vertices, f.low)] as const;
  });
  const indices = cutLips(m.getIndices() as ArrayLike<number>, f);
  const mat = m.material;
  const total = f.vertices + f.low.length;
  const geometry = m.geometry;
  if (geometry) for (const [kind, data] of kinds) geometry.setVerticesData(kind, data, false, data.length / total);
  m.setIndices(indices, total);
  m.material = mat;
}

/** Colors in the triangles that line the mouth. */
function paintMouth(c: AssetContainer, f: FaceShapes): Uint8Array {
  const m = c.meshes.find((x) => x.name === "Body") as Mesh;
  const uv = m.getVerticesData(VertexBuffer.UVKind) as ArrayLike<number>;
  const indices = m.getIndices() as ArrayLike<number>;
  const dark = new Map(f.dark);
  f.low.forEach((v, i) => dark.has(v) && dark.set(f.vertices + i, dark.get(v) as number));
  const out = new Uint8Array(SIZE * SIZE);
  for (let t = 0; t < indices.length; t += 3) {
    const v = [indices[t], indices[t + 1], indices[t + 2]];
    const d = v.map((k) => dark.get(k) ?? 0);
    if (Math.max(...d) === 0) continue;
    const [a, b, e] = v.map((k) => [uv[k * 2] * SIZE, uv[k * 2 + 1] * SIZE]);
    const area = (b[0] - a[0]) * (e[1] - a[1]) - (b[1] - a[1]) * (e[0] - a[0]);
    if (Math.abs(area) < 1e-6) continue;
    for (let y = Math.floor(Math.min(a[1], b[1], e[1])); y <= Math.max(a[1], b[1], e[1]); y++) {
      for (let x = Math.floor(Math.min(a[0], b[0], e[0])); x <= Math.max(a[0], b[0], e[0]); x++) {
        const w1 = ((x + 0.5 - a[0]) * (e[1] - a[1]) - (y + 0.5 - a[1]) * (e[0] - a[0])) / area;
        const w2 = ((b[0] - a[0]) * (y + 0.5 - a[1]) - (b[1] - a[1]) * (x + 0.5 - a[0])) / area;
        if (w1 < -0.05 || w2 < -0.05 || w1 + w2 > 1.05) continue;
        const i = y * SIZE + x;
        out[i] = Math.max(out[i], 255 * Math.min(1, Math.max(0, d[0] * (1 - w1 - w2) + d[1] * w1 + d[2] * w2)));
      }
    }
  }
  return out;
}

/** The tight space suit: everyone else wears loose clothes. */
const isSuit = (look: Look): boolean => look.body === "man" && !look.loose;

/** The casino's gold suit isn't made of wool. */
const SATIN = new Set(["#e8bd4a", "#c9982e", "#f0c85a"]);

/** Skin is never one color. */
const SPECKLE = (() => {
  let seed = 4711;
  return Float32Array.from({ length: 128 * 128 }, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
})();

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
  const drop = look.body === "woman" ? 0.04 : 0;
  const face = look.face ? sculpt(out, look.face, drop, m.name.startsWith("Eyebrows")) : out;
  return calmEyes(face, drop);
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

async function pixels(url: string, size = SIZE): Promise<Uint8ClampedArray> {
  const bytes = dataUrlBytes(url) ?? new Uint8Array(await (await fetch(url)).arrayBuffer());
  const image = await createImageBitmap(new Blob([bytes], { type: url.includes(".png") || url.startsWith("data:image/png") ? "image/png" : "image/webp" }), { colorSpaceConversion: "none" });
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
  ctx.drawImage(image, 0, 0);
  image.close();
  return ctx.getImageData(0, 0, size, size).data;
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
