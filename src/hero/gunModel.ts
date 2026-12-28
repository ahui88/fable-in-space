// ─────────────────────────────────────────────────────────────────────────────
// GUN MODEL — a blaster you can read: the heat is on the gun, not only on the screen.
//
// Made by scripts/guns/. The body is one mesh with one picture. The window, the vents and
// the meter are meshes of their own, because they light up. The meter's bars come in order
// in the file, so "three bars" is simply: draw the first three.
// ─────────────────────────────────────────────────────────────────────────────

import { BLASTER } from "../config/combatData";
import type { Gun, Light } from "../config/gunData";
import { Mesh, StandardMaterial, Texture, TransformNode, type Scene, type ShadowGenerator } from "../core/babylon";
import { PBRMaterial, VertexBuffer } from "../core/babylonModels";
import { unpack } from "../core/packed";
import { film } from "../look/skies";
import type { FighterPose } from "./heroAnimator";

const files = import.meta.glob(["../assets/guns/*.webp", "../assets/guns/*.bin"], { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const url = (name: string): string => files[`../assets/guns/${name}`];

const GOLD: Light = [1.5, 0.74, 0.07];
/** On the small screen, more orange: next to green, gold looks green. */
const GOLD_BAR: Light = [1.05, 0.4, 0.01];
/** Seconds the printer takes to push out the next label. */
const PRINT_TIME = 0.12;
const FLASH_TIME = 0.055;

interface Part {
  name: string;
  corners: number;
  indices: number;
  /** Its middle. */
  at: [number, number, number];
  /** So many equal pieces, in order. */
  steps?: number;
}

export class GunModel {
  /** The grip is at 0, up is y, the muzzle is along z. */
  readonly root: TransformNode;
  private readonly parts = new Map<string, { mesh: Mesh; part: Part }>();
  private readonly lights = new Map<string, StandardMaterial>();
  private readonly flash: Mesh[] = [];

  private constructor(private readonly scene: Scene, private readonly gun: Gun) {
    this.root = new TransformNode("gun", scene);
  }

  /** A bad connection mustn't stop the game: without its file the hero shoots with an invisible one. */
  static async load(scene: Scene, gun: Gun): Promise<GunModel> {
    const model = new GunModel(scene, gun);
    for (let tries = 0; tries < 3; tries++) {
      try {
        await model.build();
        break;
      } catch (e) {
        console.warn("The blaster didn't load", e);
        await new Promise((done) => setTimeout(done, 700));
      }
    }
    model.addFlash();
    return model;
  }

  castShadows(shadows: ShadowGenerator): void {
    const body = this.parts.get("body");
    if (body) shadows.addShadowCaster(body.mesh);
  }

  /** @param inHand only a gun that's in the hand can flash */
  show(p: FighterPose, inHand: boolean): void {
    const { window, vents, meter } = this.gun.look;
    const hot = p.overheated ? 1 : p.heat ** 2;
    // Full graphics tone the picture down afterwards, like film. There it needs more light.
    const bright = film.mode === "light" ? 1 : 1.5;
    // Locked, it blinks: that's what "not now" looks like.
    const blink = p.overheated ? 0.55 + 0.45 * Math.sin(p.sinceShot * 22) : 1;
    this.light("window", p.boosted ? GOLD : mix(window, p.overheated ? blink : 0), bright);
    this.light("vents", mix(vents, hot), bright);
    this.light("meter", p.overheated ? scale(meter[1], blink) : p.boosted ? GOLD_BAR : meter[p.heat >= BLASTER.heat.warnAt ? 1 : 0], bright);

    const bars = this.parts.get("meter");
    if (bars) {
      const { steps = 1, indices } = bars.part;
      const lit = Math.min(steps, Math.max(1, Math.ceil(p.heat * steps - 1e-6))); // one bar says "on"
      bars.mesh.subMeshes[0].indexCount = (indices / steps) * lit;
    }
    // The label slides out of the printer again after every shot.
    const label = this.parts.get("label");
    if (label) {
      const k = Math.min(1, p.sinceShot / PRINT_TIME);
      label.mesh.scaling.z = 0.15 + 0.85 * k;
      label.mesh.position.z = label.part.at[2] * (1 - label.mesh.scaling.z) - 0.03 * (1 - k);
    }
    const flashing = inHand && p.sinceShot < FLASH_TIME && !p.action;
    for (const [i, m] of this.flash.entries()) {
      m.setEnabled(flashing);
      if (!flashing) continue;
      const k = 1 - p.sinceShot / FLASH_TIME;
      m.scaling.setAll((p.boosted ? 1.5 : 1) * (0.6 + 0.6 * k));
      m.rotation.z = i * 2.1 + Math.floor(p.sinceShot * 1000);
    }
    if (flashing) {
      const [r, g, b] = p.boosted ? GOLD : this.gun.shot.color;
      (this.flash[0].material as StandardMaterial).emissiveColor.set(r * bright, g * bright, b * bright);
    }
  }

  private light(name: string, [r, g, b]: Light, bright: number): void {
    this.lights.get(name)?.emissiveColor.set(r * bright, g * bright, b * bright);
  }

  private async build(): Promise<void> {
    const { scene, gun } = this;
    const name = gun.look.model;
    const packed = await unpack(url(`${name}.bin`));
    const size = new DataView(packed).getUint32(0, true);
    const list = JSON.parse(new TextDecoder().decode(new Uint8Array(packed, 4, size))) as Part[];
    let at = 4 + size;
    const take = <T>(read: (from: number) => T, length: number): T => {
      const out = read(at);
      at += Math.ceil(length / 4) * 4;
      return out;
    };
    const paint = this.paint(name);
    for (const part of list) {
      const n = part.corners;
      const m = new Mesh(`gun ${part.name}`, scene);
      m.setVerticesData(VertexBuffer.PositionKind, Float32Array.from(take((o) => new Int16Array(packed, o, n * 3), n * 6), (v) => v / 1e5));
      m.setVerticesData(VertexBuffer.NormalKind, Float32Array.from(take((o) => new Int8Array(packed, o, n * 3), n * 3), (v) => v / 127));
      m.setVerticesData(VertexBuffer.UVKind, Float32Array.from(take((o) => new Uint16Array(packed, o, n * 2), n * 4), (v) => v / 65535));
      m.setIndices(take((o) => new Uint16Array(packed, o, part.indices), part.indices * 2));
      m.parent = this.root;
      m.isPickable = false;
      m.metadata = { dark: true };
      if (part.name === "body" || part.name === "label") {
        m.material = paint;
        m.receiveShadows = true;
      } else {
        const lamp = this.lamp(`gun ${part.name}`);
        this.lights.set(part.name, lamp);
        m.material = lamp;
      }
      this.parts.set(part.name, { mesh: m, part });
    }
  }

  private paint(name: string): PBRMaterial {
    const p = new PBRMaterial(`gun ${name}`, this.scene);
    const picture = (kind: string, isColor: boolean) => {
      const t = new Texture(url(`${name}-${kind}.webp`), this.scene);
      t.gammaSpace = isColor;
      t.anisotropicFilteringLevel = 8;
      return t;
    };
    p.albedoTexture = picture("col", true);
    p.bumpTexture = picture("nrm", false);
    p.metallicTexture = picture("orm", false);
    p.useRoughnessFromMetallicTextureAlpha = false;
    p.useRoughnessFromMetallicTextureGreen = p.useMetallnessFromMetallicTextureBlue = true;
    p.metallic = p.roughness = 1;
    p.backFaceCulling = false;
    p.environmentIntensity = 2;
    return p;
  }

  private lamp(name: string): StandardMaterial {
    const m = new StandardMaterial(name, this.scene);
    m.disableLighting = true;
    m.backFaceCulling = false;
    return m;
  }

  /** A star of light at the muzzle: two of them, turned against each other. */
  private addFlash(): void {
    const mat = this.lamp("gun flash");
    mat.alphaMode = 1; // adds its light to what's behind it
    mat.alpha = 0.999;
    mat.disableDepthWrite = true;
    const [up, forward] = this.gun.look.muzzle;
    for (const depth of [0.02, 0.1]) {
      const m = new Mesh("gun flash", this.scene);
      const points = 7;
      const places = [0, 0, depth], colors = [1, 1, 1, 1], indices: number[] = [];
      for (let i = 0; i < points * 2; i++) {
        const a = (i / (points * 2)) * Math.PI * 2;
        const r = i % 2 ? 0.03 : 0.1 + 0.05 * ((i * 7) % 5) / 4;
        places.push(Math.cos(a) * r * 1.5, Math.sin(a) * r, 0);
        colors.push(0, 0, 0, 1);
        indices.push(0, i + 1, ((i + 1) % (points * 2)) + 1);
      }
      m.setVerticesData(VertexBuffer.PositionKind, places);
      m.setVerticesData(VertexBuffer.NormalKind, places.map((_, i) => (i % 3 === 2 ? 1 : 0)));
      m.setVerticesData(VertexBuffer.ColorKind, colors);
      m.setIndices(indices);
      m.hasVertexAlpha = false;
      m.material = mat;
      m.parent = this.root;
      m.position.set(0, up, forward);
      m.isPickable = false;
      m.setEnabled(false);
      this.flash.push(m);
    }
  }
}

function mix([a, b]: [Light, Light], k: number): Light {
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

function scale(a: Light, k: number): Light {
  return [a[0] * k, a[1] * k, a[2] * k];
}
