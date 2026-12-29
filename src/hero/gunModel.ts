// ─────────────────────────────────────────────────────────────────────────────
// GUN MODEL — a blaster you can read: the heat is on the gun, not only on the screen.
//
// Made by scripts/guns/. The body is one mesh with one picture. The window, the vents and
// the meter are meshes of their own, because they light up. The meter's bars come in order
// in the file, so "three bars" is simply: draw the first three.
// ─────────────────────────────────────────────────────────────────────────────

import { BLASTER } from "../config/combatData";
import { gunOf, type Gun, type GunId, type Light } from "../config/gunData";
import { Mesh, StandardMaterial, TransformNode, type Scene, type ShadowGenerator } from "../core/babylon";
import { PBRMaterial, VertexBuffer } from "../core/babylonModels";
import { unpack } from "../core/packed";
import { film } from "../look/skies";
import { smallTexture } from "../look/squeeze/squeeze";
import type { FighterPose } from "./heroAnimator";

const files = import.meta.glob(["../assets/guns/*.webp", "../assets/guns/*.bin"], { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const url = (name: string): string => files[`../assets/guns/${name}`];

const GOLD: Light = [1.5, 0.74, 0.07];
/** On the small screen, more orange: next to green, gold looks green. */
const GOLD_BAR: Light = [1.05, 0.4, 0.01];
/** Seconds the printer takes to push out the next label. */
const PRINT_TIME = 0.12;
const FLASH_TIME = 0.055;
/** Seconds the cylinder takes for one step. */
const SPIN_TIME = 0.16;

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
  /** The metal that glows when it's hot. */
  private hotPaint: PBRMaterial | null = null;
  /** How far the plates have slid apart, 0 to 1. */
  private gape = 0;
  /** All its files arrived. */
  isWhole = false;

  private constructor(private readonly scene: Scene, private readonly gun: Gun) {
    this.root = new TransformNode("gun", scene);
  }

  /** A bad connection mustn't stop the game: without its file the hero shoots with an invisible one. */
  static async load(scene: Scene, gun: Gun): Promise<GunModel> {
    const model = new GunModel(scene, gun);
    for (let tries = 0; tries < 3; tries++) {
      try {
        await model.build();
        model.isWhole = true;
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
    for (const { mesh, part } of this.parts.values()) if (part.name === "body" || part.name.startsWith("plate")) shadows.addShadowCaster(mesh);
  }

  /** @param inHand only a gun that's in the hand can flash */
  show(p: FighterPose, inHand: boolean): void {
    const { look } = this.gun;
    const hot = p.overheated ? 1 : p.heat ** 2;
    // Full graphics tone the picture down afterwards, like film. There it needs more light.
    const bright = film.mode === "light" ? 1 : 1.5;
    // Locked, it blinks: that's what "not now" looks like.
    const blink = p.overheated ? 0.55 + 0.45 * Math.sin(p.sinceShot * 22) : 1;
    for (const [name, l] of Object.entries(look.lights)) {
      const gold = p.boosted && (name === "window" || name === "wire");
      this.light(name, gold ? GOLD : mix([l.cold, l.hot], l.on === "heat" ? hot : p.overheated ? blink : 0), bright);
    }
    if (look.meter) {
      const { safe, warn, rest } = look.meter;
      this.light("meter", p.overheated ? scale(warn, blink) : p.boosted ? GOLD_BAR : p.heat >= BLASTER.heat.warnAt ? warn : safe, bright);
      this.with("meter", (mesh, { steps = 1, indices }) => {
        const lit = Math.min(steps, Math.max(rest, Math.ceil(p.heat * steps - 1e-6)));
        mesh.setEnabled(lit > 0);
        mesh.subMeshes[0].indexCount = (indices / steps) * lit;
      });
    }
    if (this.hotPaint) this.hotPaint.emissiveColor.set(1.5 * hot * bright, 0.2 * hot ** 1.5 * bright, 0.01 * hot * bright);
    // The cylinder moves up by one: the cells turn into place, so the newest is always on top.
    if (look.spins) {
      const left = (1 - Math.min(1, p.sinceShot / SPIN_TIME)) ** 2;
      for (const name of ["spin", "meter"]) this.turn(name, 2, (left * Math.PI) / 4);
    }
    if (look.needle) {
      const [cold, full] = look.needle;
      const shiver = p.overheated ? Math.sin(p.sinceShot * 60) * 0.06 : 0;
      this.turn("needle", 0, -(cold + (full - cold) * (p.overheated ? 1 : p.heat) + shiver));
    }
    if (look.spread !== undefined) {
      // The hotter, the wider: the plates slide along the wire, and the wire comes along.
      this.gape += ((p.overheated ? 1.15 : p.heat) - this.gape) * 0.25;
      const gap = this.gape * look.spread;
      for (let i = 2; i <= 7; i++) this.with(`plate ${i}`, (m) => (m.position.z = gap * (i - 1)));
      this.with("wire", (m) => (m.scaling.z = 1 + (gap * 6) / look.muzzle[1]));
    }
    // The label slides out of the printer again after every shot.
    this.with("label", (mesh, { at }) => {
      const k = Math.min(1, p.sinceShot / PRINT_TIME);
      mesh.scaling.z = 0.15 + 0.85 * k;
      mesh.position.z = at[2] * (1 - mesh.scaling.z) - 0.03 * (1 - k);
    });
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

  private with(name: string, then: (mesh: Mesh, part: Part) => void): void {
    const p = this.parts.get(name);
    if (p) then(p.mesh, p.part);
  }

  /** Turns a part around its own middle. @param axis 0 = x, 2 = z */
  private turn(name: string, axis: 0 | 2, angle: number): void {
    this.with(name, (m, { at: [x, y, z] }) => {
      const c = Math.cos(angle), s = Math.sin(angle);
      if (axis === 0) {
        m.rotation.x = angle;
        m.position.set(0, y - (y * c - z * s), z - (y * s + z * c));
      } else {
        m.rotation.z = angle;
        m.position.set(x - (x * c - y * s), y - (x * s + y * c), 0);
      }
    });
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
      if (!(part.name in gun.look.lights) && part.name !== "meter") {
        m.material = paint;
        if (part.name === gun.look.glowing) {
          // The same pictures, not copies: copies made before the pictures arrive stay empty
          const hot = paint.clone("gun hot metal", true);
          for (const k of ["albedoTexture", "bumpTexture", "metallicTexture"] as const) {
            if (hot[k] !== paint[k]) hot[k]?.dispose();
            hot[k] = paint[k];
          }
          m.material = this.hotPaint = hot;
        }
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
    const size = 0.8 + this.gun.kick * 2.5; // a heavier shot, a bigger flash
    for (const depth of [0.02, 0.1]) {
      const m = new Mesh("gun flash", this.scene);
      const points = 7;
      const places = [0, 0, depth], colors = [1, 1, 1, 1], indices: number[] = [];
      for (let i = 0; i < points * 2; i++) {
        const a = (i / (points * 2)) * Math.PI * 2;
        const r = i % 2 ? 0.03 : 0.1 + 0.05 * ((i * 7) % 5) / 4;
        places.push(Math.cos(a) * r * 1.5 * size, Math.sin(a) * r * size, 0);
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

/** Milliseconds before trying again to get a gun that didn't load. */
const RETRY = 10000;

/** The hero's guns. One is loaded when he gets it, so nobody downloads what he doesn't have. */
export class GunRack {
  private readonly ready = new Map<GunId, GunModel>();
  private readonly loading = new Set<GunId>();

  constructor(private readonly scene: Scene, private readonly shadows: ShadowGenerator) {}

  /** @returns null while it's still on its way */
  get(id: GunId): GunModel | null {
    if (!this.ready.has(id)) void this.load(id);
    return this.ready.get(id) ?? null;
  }

  async load(id: GunId): Promise<void> {
    if (this.loading.has(id)) return;
    this.loading.add(id);
    const gun = await GunModel.load(this.scene, gunOf(id));
    if (!gun.isWhole) {
      gun.root.dispose();
      setTimeout(() => this.loading.delete(id), RETRY); // the connection may come back
      return;
    }
    gun.castShadows(this.shadows);
    gun.root.setEnabled(false);
    this.ready.set(id, gun);
  }
}
