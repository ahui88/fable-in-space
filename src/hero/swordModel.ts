// ─────────────────────────────────────────────────────────────────────────────
// SWORD MODEL — "Overhead": hull plates on a live wire, with a cargo strap for a grip.
//
// Made by scripts/sword/. The file holds a few meshes, one per material. Every corner knows
// which plate it belongs to, and every plate is a bone. So the graphics card moves the
// plates, and the whole sword is only seven things to draw, folded or not.
// ─────────────────────────────────────────────────────────────────────────────

import { Color3, Matrix, Mesh, Quaternion, StandardMaterial, TransformNode, Vector3, type Scene, type ShadowGenerator } from "../core/babylon";
import { Bone, PBRMaterial, Skeleton, VertexBuffer } from "../core/babylonModels";
import { unpack } from "../core/packed";
import { film } from "../look/skies";
import { smallTexture } from "../look/squeeze/squeeze";
import { foldSword, PLATES, WIRE_FROM } from "./swordFold";

const files = import.meta.glob(["../assets/sword/*.webp", "../assets/sword/*.bin"], { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const url = (name: string): string => files[`../assets/sword/${name}`];

const WIRE = new Color3(0.32, 1.2, 1.08);
/** The edge: just warm, in a swing, and at the top of a heavy. */
const WARM = new Color3(1.5, 0.24, 0.05);
const HOT = new Color3(2.4, 0.52, 0.12);
const WHITE_HOT = new Color3(2.8, 1.9, 1);
const X = new Vector3(1, 0, 0);

interface Part {
  name: string;
  corners: number;
  indices: number;
  /** The largest texture coordinate, so that small numbers can hold them all. */
  most: number;
}

export class SwordModel {
  readonly root: TransformNode;
  private readonly bones: Bone[] = [];
  private readonly skeleton: Skeleton;
  private glowing: Mesh[] = [];
  private heatMat: StandardMaterial;
  private haloMat: StandardMaterial;
  private wireMat: StandardMaterial;
  private shown = "";

  private constructor(private readonly scene: Scene) {
    this.root = new TransformNode("blade", scene);
    this.skeleton = new Skeleton("sword", "sword", scene);
    // The hilt, the plates, and the piece of wire after each plate.
    for (let i = 0; i <= PLATES * 2; i++) this.bones.push(new Bone(`plate ${i}`, this.skeleton, null, Matrix.Identity(), Matrix.Identity()));
    this.heatMat = this.light("sword heat");
    this.wireMat = this.light("sword wire");
    this.wireMat.emissiveColor = WIRE;
    this.haloMat = this.light("sword halo");
    for (const m of [this.heatMat, this.haloMat]) {
      m.alphaMode = 1; // adds its light to what's behind it
      m.alpha = 0.999;
      m.disableDepthWrite = true;
    }
  }

  /** A bad connection mustn't stop the game: without its file the hero fights with an invisible one. */
  static async load(scene: Scene): Promise<SwordModel> {
    const sword = new SwordModel(scene);
    for (let tries = 0; tries < 3; tries++) {
      try {
        await sword.build();
        break;
      } catch (e) {
        console.warn("The sword didn't load", e);
        await new Promise((done) => setTimeout(done, 700));
      }
    }
    sword.show(0, false, 0, 0);
    return sword;
  }

  private async build(): Promise<void> {
    const { scene } = this;
    const packed = await unpack(url("sword.bin"));
    const size = new DataView(packed).getUint32(0, true);
    const parts = JSON.parse(new TextDecoder().decode(new Uint8Array(packed, 4, size))) as Part[];
    let at = 4 + size;
    const take = <T>(read: (from: number) => T, length: number): T => {
      const out = read(at);
      at += Math.ceil(length / 4) * 4;
      return out;
    };
    for (const p of parts) {
      const n = p.corners;
      const m = new Mesh(`sword ${p.name}`, scene);
      m.setVerticesData(VertexBuffer.PositionKind, Float32Array.from(take((o) => new Int16Array(packed, o, n * 3), n * 6), (v) => v / 1e5));
      m.setVerticesData(VertexBuffer.NormalKind, Float32Array.from(take((o) => new Int8Array(packed, o, n * 3), n * 3), (v) => v / 127));
      const uvs = Float32Array.from(take((o) => new Int16Array(packed, o, n * 2), n * 4), (v) => (v / 32767) * p.most);
      m.setVerticesData(VertexBuffer.UVKind, uvs);
      const plate = take((o) => new Uint8Array(packed, o, n), n);
      const which = new Float32Array(n * 4);
      const weight = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        which[i * 4] = plate[i];
        weight[i * 4] = 1;
      }
      m.setVerticesData(VertexBuffer.MatricesIndicesKind, which);
      m.setVerticesData(VertexBuffer.MatricesWeightsKind, weight);
      if (p.name === "metal") {
        const rgb = take((o) => new Uint8Array(packed, o, n * 3), n * 3);
        m.setVerticesData(VertexBuffer.ColorKind, Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 === 3 ? 1 : rgb[Math.floor(i / 4) * 3 + (i % 4)] / 255)));
      }
      if (p.name === "halo" || p.name === "heat") m.setVerticesData(VertexBuffer.ColorKind, p.name === "halo" ? haloLight(uvs) : heatLight(uvs));
      m.setIndices(take((o) => new Uint16Array(packed, o, p.indices), p.indices * 2));
      m.numBoneInfluencers = 1;
      m.skeleton = this.skeleton;
      m.parent = this.root;
      m.isPickable = false;
      m.alwaysSelectAsActiveMesh = true; // folded or open, its size on paper is wrong
      this.dress(m, p.name);
    }
  }

  castShadows(shadows: ShadowGenerator): void {
    for (const m of this.root.getChildMeshes()) if (/blade|paint|metal|strap/.test(m.name)) shadows.addShadowCaster(m);
  }

  /**
   * @param open 0 = just the hilt, 1 = a sword
   * @param heat 0 = cold, 1 = as hot as in a swing, 2 = white
   * @param spread extra meters between the plates
   */
  show(open: number, isLong: boolean, heat: number, spread: number): void {
    const now = `${open.toFixed(4)} ${isLong} ${spread.toFixed(4)}`;
    if (now !== this.shown) {
      this.shown = now;
      const places = new Map(foldSword(open, isLong, spread).map((p) => [p.plate, p]));
      for (let i = 1; i <= PLATES; i++) {
        const p = places.get(i);
        const s = Math.max(p?.size ?? 0, 1e-5); // exactly zero upsets the math of light
        const m = Matrix.Compose(new Vector3(s, s, s), Quaternion.RotationAxis(X, p?.turn ?? 0), new Vector3(p?.x ?? 0, p?.y ?? 0, p?.z ?? 0));
        this.bones[i].updateMatrix(m, false);
        const pull = Math.max(1 - (p?.folded ?? 1), 1e-3);
        const wire = Matrix.Scaling(1, 1, pull);
        wire.setTranslationFromFloats(0, 0, WIRE_FROM * (1 - pull));
        this.bones[PLATES + i].updateMatrix(wire.multiply(m), false);
      }
      for (const m of this.glowing) m.setEnabled(open > 0.02);
    }
    const color = heat <= 1 ? Color3.Lerp(WARM, HOT, heat) : Color3.Lerp(HOT, WHITE_HOT, heat - 1);
    this.heatMat.emissiveColor = color;
    // Folded plates lie on top of each other: too much light in one place.
    // Full graphics tone the picture down afterwards, like film. There it needs more.
const glow = (film.mode === "light" ? 1 : 1.7) * (1 + 0.9 * Math.min(1, heat)) * open * open;
    this.haloMat.emissiveColor.set(color.r * glow, color.g * glow * 0.5, color.b * glow * 0.4); // redder than the edge, or it turns yellow in daylight
  }

  private dress(m: Mesh, name: string): void {
    if (name === "heat" || name === "halo") this.glowing.push(m);
    if (name === "wire") m.material = this.wireMat;
    else if (name === "heat" || name === "halo") {
      m.material = name === "heat" ? this.heatMat : this.haloMat;
      m.hasVertexAlpha = false;
    } else {
      const p = new PBRMaterial(`sword ${name}`, this.scene);
      p.backFaceCulling = false;
      p.environmentIntensity = 5; // polished things need something to mirror, and the sky alone is dim
      p.metallic = name === "blade" ? 0.62 : name === "strap" ? 0 : 0.75;
      p.roughness = 1;
      if (name === "metal") p.roughness = 0.4;
      else {
        const picture = (kind: string, isColor: boolean) => {
          const t = smallTexture(url(`${name}-${kind}.webp`), this.scene);
          t.gammaSpace = isColor;
          t.anisotropicFilteringLevel = 8;
          return t;
        };
        p.albedoTexture = picture("col", true);
        p.bumpTexture = picture("nrm", false);
        p.metallicTexture = picture("orm", false);
        p.useRoughnessFromMetallicTextureAlpha = false;
        p.useRoughnessFromMetallicTextureGreen = p.useMetallnessFromMetallicTextureBlue = true;
      }
      m.material = p;
      m.receiveShadows = true;
    }
    m.metadata = { dark: true };
  }

  private light(name: string): StandardMaterial {
    const e = new StandardMaterial(name, this.scene);
    e.disableLighting = true;
    e.backFaceCulling = false;
    return e;
  }
}

/** The steel glows at the edge and cools off toward the middle. */
function heatLight(uvs: Float32Array): Float32Array {
  const out = new Float32Array(uvs.length * 2);
  for (let i = 0; i < uvs.length / 2; i++) {
    const a = (1 - uvs[i * 2 + 1]) ** 1.3;
    out.set([a, a * a ** 0.4, a * a, 1], i * 4); // cooler steel glows redder
  }
  return out;
}

/** Brightest at the edge, gone at the rim. */
function haloLight(uvs: Float32Array): Float32Array {
  const out = new Float32Array(uvs.length * 2);
  for (let i = 0; i < uvs.length / 2; i++) {
    const from = Math.max(0, 1 - Math.abs(uvs[i * 2 + 1] * 2 - 1));
    const end = Math.min(1, uvs[i * 2] * 20, (1 - uvs[i * 2]) * 20);
    const a = 0.42 * from ** 2.6 * end;
    out.set([a, a, a, 1], i * 4);
  }
  return out;
}
