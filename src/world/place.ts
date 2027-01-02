// ─────────────────────────────────────────────────────────────────────────────
// PLACE — somewhere you can be: a planet, or the inside of your ship.
//
// All places live in one world, hundreds of meters apart. A place is built the first
// time you go there. When you leave, everything in it is switched off: it costs no
// drawing time, and it's exactly as you left it when you come back.
// They share one sun, one sky light and one set of shadows, tuned per place.
// ─────────────────────────────────────────────────────────────────────────────

import type { PaintSpot } from "../config/paintData";
import type { PersonId, PlaceId } from "../config/storyData";
import { Color3, Color4, DirectionalLight, HemisphericLight, ShadowGenerator, Vector3, type GlowLayer, type Node, type Scene } from "../core/babylon";
import type { View } from "../config/viewData";
import { RawCubeTexture, SphericalPolynomial } from "../core/babylonModels";
import { surroundings } from "../look/skies";
import { seeSurfaces } from "../look/surface";
import { airSeen, viewAt } from "../look/viewpoint";
import { makeGlow, type Level } from "./levelKit";

export interface Spot {
  at: Vector3;
  yaw: number;
  /** Sitting down, for people. */
  sits?: boolean;
}

/** How new the ship looks inside. */
export type ShipCondition = 1 | 2 | 3;

/** What you can use, besides people. */
export type UseId = "ship" | "outside" | "map" | "mirror" | "slots" | "house" | "board" | "vein" | "box" | "statue" | "garage" | "desk" | "bunk" | "stove" | "seat" | `easel ${PaintSpot}`;
export interface Usable {
  id: UseId;
  at: Vector3;
  /** Meters. */
  reach: number;
}

export interface Place extends Level {
  id: PlaceId;
  people: Partial<Record<PersonId, Spot>>;
  usables: Usable[];
  /** Where you stand after coming through the ship's door. */
  door: Spot;
  /** Where the hero wakes up after a knockout: standing, or on the edge of a bed. `view`: where the camera looks. */
  wake: Spot & { sits?: boolean; view?: number };
  /** On the ship: the pilot's seat, where you stand after a sleep, and who stands where at a dinner. */
  seat?: Spot;
  bedside?: Spot;
  dinner?: { hero: Spot; guest: Spot; nan: Spot };
  /** Is this point inside? Whoever isn't gets put back at the door. */
  holds?: (p: Vector3) => boolean;
  /** Where the dog can find something. */
  digs: Vector3[];
  air: Air;
  gateSpot: Vector3;
  /** Where your statue goes, by how things ended here. */
  statueSpot?: (ending: string) => Spot;
  isInYard: (p: Vector3) => boolean;
  setGate: (open: boolean) => void;
  show: (group: string, visible: boolean) => void;
  /** On the ship: 1 = junker, 2 = patched up, 3 = flagship. Done when it can be seen; false if it couldn't be loaded. */
  renew?: (condition: ShipCondition) => Promise<boolean>;
  /** The wheel of house rules. Turns until it shows this rule. */
  spinWheel?: (rule: number) => void;
}

/** Light and weather. */
export interface Air {
  background: [number, number, number];
  fog: { density: number; color: [number, number, number] };
  sky: { strength: number; color: [number, number, number]; ground: [number, number, number] };
  sun: { strength: number; color: [number, number, number]; direction: [number, number, number] };
  /** Shining things reflect this much of what's around them. 1 = normal. */
  look?: { mirror?: number };
}

/** Something that looks different to a good or a wicked hero. */
export interface Seen {
  see(v: View): void;
}

/** Lit surfaces and unlit ones count light differently. These keep the places as bright as they were designed. */
const SUN = 2.9;
const SKY = 1.0;

export class Lighting {
  readonly shadows: ShadowGenerator;
  readonly glow: GlowLayer;
  private sky: HemisphericLight;
  readonly sun: DirectionalLight;
  /** How strong the sun is here, before anything else changes it. */
  sunSet = 0;
  private air: Air | null = null;
  private view: View = viewAt(0);
  private seen: Seen[] = [];
  private mirror: RawCubeTexture | null = null;

  constructor(private readonly scene: Scene) {
    scene.ambientColor = new Color3(0.3, 0.26, 0.26);
    scene.fogMode = 2;
    this.sky = new HemisphericLight("skyLight", new Vector3(0.1, 1, -0.2), scene);
    const sun = (this.sun = new DirectionalLight("sun", new Vector3(0, -1, 0), scene));
    // Shadows only around the hero: a picture of a whole town would be far too coarse.
    sun.autoUpdateExtends = false;
    sun.autoCalcShadowZBounds = false;
    [sun.orthoLeft, sun.orthoRight, sun.orthoTop, sun.orthoBottom] = [-26, 26, 26, -26];
    sun.shadowMinZ = 1;
    sun.shadowMaxZ = 110;
    this.shadows = new ShadowGenerator(2048, sun);
    this.shadows.usePercentageCloserFiltering = true;
    this.shadows.bias = 0.002;
    this.shadows.normalBias = 0.03;
    this.glow = makeGlow(scene, 0.55);
  }

  /** Skies and planets change with the view, too. */
  watch(...things: Seen[]): void {
    for (const t of things) {
      this.seen.push(t);
      t.see(this.view);
    }
  }

  set(a: Air): void {
    this.air = a;
    this.apply();
  }

  /** The hero sees things differently now. */
  see(v: View): void {
    this.view = v;
    seeSurfaces(v);
    for (const s of this.seen) s.see(v);
    this.apply();
  }

  private apply(): void {
    if (!this.air) return;
    const a = airSeen(this.air, this.view);
    this.scene.clearColor = new Color4(...a.background, 1);
    this.scene.fogDensity = a.fog.density;
    this.scene.fogColor = new Color3(...a.fog.color);
    this.sky.intensity = a.sky.strength * SKY;
    this.sky.diffuse = new Color3(...a.sky.color);
    this.sky.groundColor = new Color3(...a.sky.ground);
    this.sun.intensity = this.sunSet = a.sun.strength * SUN;
    this.sun.diffuse = new Color3(...a.sun.color);
    this.sun.direction = new Vector3(...a.sun.direction).normalize();
    this.reflect(a);
  }

  /** What polished things reflect: the air of this place, in a picture smaller than an icon. */
  private reflect(a: Air): void {
    const { scene } = this;
    const c = (v: [number, number, number], s: number) => new Color3(...v).scale(s).toLinearSpace();
    const side = a.fog.density > 0 ? c(a.fog.color, 0.95) : c(a.sky.color, 0.42);
    const pictures = surroundings(c(a.sky.color, 0.35 + 0.5 * Math.min(1, a.sky.strength)), side, c(a.sky.ground, 0.6), c(a.sun.color, 1), this.sun.direction.scale(-1));
    if (this.mirror) this.mirror.update(pictures, 5, 0, false);
    else {
      const m = (this.mirror = new RawCubeTexture(scene, pictures, 32, 5, 0, true, false, 3));
      m.gammaSpace = false;
      m.sphericalPolynomial = new SphericalPolynomial(); // soft light comes from the sky light
      scene.environmentTexture = m;
      // After the graphics card resets, Babylon rebuilds every picture on this list, but forgets to put this kind on it.
      if (m._texture) scene.getEngine().getLoadedTexturesCache().push(m._texture);
    }
    scene.environmentIntensity = 0.55 * (a.look?.mirror ?? 1) * (0.75 + 0.6 * this.view.shine);
  }

  /** Back to how this place looks by itself. */
  again(): void {
    for (const s of this.seen) s.see(this.view);
    this.apply();
  }

  /** The day moved on: the skies again, and what polished things mirror. */
  repaint(pictures: Uint8Array[], strength: number): void {
    for (const s of this.seen) s.see(this.view);
    this.mirror?.update(pictures, 5, 0, false);
    this.scene.environmentIntensity = strength;
  }

  follow(hero: Vector3): void {
    this.sun.position.copyFrom(hero).subtractInPlace(this.sun.direction.scale(55));
  }
}

/** Every place so far, and the one you're in. */
export class Places {
  private built = new Map<PlaceId, { place: Place; nodes: Node[] }>();
  /** What was visible when we left. */
  private asleep = new Map<PlaceId, Node[]>();
  here!: Place;

  constructor(private readonly scene: Scene, readonly lighting: Lighting, private readonly builders: Record<PlaceId, (scene: Scene, lighting: Lighting) => Place>) {}

  /** Go there. The first time takes a moment. */
  enter(id: PlaceId): Place {
    const { scene } = this;
    if (this.here && this.here.id !== id) this.leave(this.here.id);
    let entry = this.built.get(id);
    if (!entry) {
      const before = new Set<Node>([...scene.meshes, ...scene.transformNodes, ...scene.lights]);
      const place = this.builders[id](scene, this.lighting);
      const nodes = [...scene.meshes, ...scene.transformNodes, ...scene.lights].filter((n) => !before.has(n) && n.parent === null);
      this.built.set(id, (entry = { place, nodes }));
    }
    for (const n of this.asleep.get(id) ?? []) n.setEnabled(true);
    this.asleep.delete(id);
    this.here = entry.place;
    this.lighting.set(entry.place.air);
    return entry.place;
  }

  /** Switches off where you are, without going anywhere. enter() with the same place wakes it up. */
  get isAsleep(): boolean {
    return this.asleep.has(this.here.id);
  }

  sleep(): void {
    this.leave(this.here.id);
  }

  private leave(id: PlaceId): void {
    const awake = (this.built.get(id)?.nodes ?? []).filter((n) => n.isEnabled(false));
    for (const n of awake) n.setEnabled(false);
    this.asleep.set(id, awake);
  }
}

/** The same "random" numbers every time, so a place looks the same on every visit. */
export function random(seed: number): () => number {
  let s = seed * 7919;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
