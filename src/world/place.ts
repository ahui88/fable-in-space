// ─────────────────────────────────────────────────────────────────────────────
// PLACE — somewhere you can be: a planet, or the inside of your ship.
//
// All places live in one world, hundreds of meters apart. A place is built the first
// time you go there. When you leave, everything in it is switched off: it costs no
// drawing time, and it's exactly as you left it when you come back.
// They share one sun, one sky light and one set of shadows, tuned per place.
// ─────────────────────────────────────────────────────────────────────────────

import type { PersonId, PlaceId } from "../config/storyData";
import { Color3, Color4, DirectionalLight, HemisphericLight, ShadowGenerator, Vector3, type GlowLayer, type Node, type Scene } from "../core/babylon";
import { makeGlow, type Level } from "./levelKit";

export interface Spot {
  at: Vector3;
  yaw: number;
}

/** What you can use, besides people. */
export type UseId = "ship" | "outside" | "map" | "mirror" | "slots" | "house" | "board" | "vein" | "box" | "statue" | "garage" | "desk";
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
  /** Where the hero wakes up after a knockout. */
  wake: Spot;
  /** Where the dog can find something. */
  digs: Vector3[];
  air: Air;
  gateSpot: Vector3;
  /** Where your statue goes, by how things ended here. */
  statueSpot?: (ending: string) => Spot;
  isInYard: (p: Vector3) => boolean;
  setGate: (open: boolean) => void;
  show: (group: string, visible: boolean) => void;
  /** The wheel of house rules. Turns until it shows this rule. */
  spinWheel?: (rule: number) => void;
}

/** Light and weather. */
export interface Air {
  background: [number, number, number];
  fog: { density: number; color: [number, number, number] };
  sky: { strength: number; color: [number, number, number]; ground: [number, number, number] };
  sun: { strength: number; color: [number, number, number]; direction: [number, number, number] };
}

export class Lighting {
  readonly shadows: ShadowGenerator;
  readonly glow: GlowLayer;
  private sky: HemisphericLight;
  private sun: DirectionalLight;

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

  set(a: Air): void {
    this.scene.clearColor = new Color4(...a.background, 1);
    this.scene.fogDensity = a.fog.density;
    this.scene.fogColor = new Color3(...a.fog.color);
    this.sky.intensity = a.sky.strength;
    this.sky.diffuse = new Color3(...a.sky.color);
    this.sky.groundColor = new Color3(...a.sky.ground);
    this.sun.intensity = a.sun.strength;
    this.sun.diffuse = new Color3(...a.sun.color);
    this.sun.direction = new Vector3(...a.sun.direction).normalize();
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
      const before = new Set<Node>([...scene.meshes, ...scene.transformNodes]);
      const place = this.builders[id](scene, this.lighting);
      const nodes = [...scene.meshes, ...scene.transformNodes].filter((n) => !before.has(n) && n.parent === null);
      this.built.set(id, (entry = { place, nodes }));
    }
    for (const n of this.asleep.get(id) ?? []) n.setEnabled(true);
    this.asleep.delete(id);
    this.here = entry.place;
    this.lighting.set(entry.place.air);
    return entry.place;
  }

  /** Switches off where you are, without going anywhere. enter() with the same place wakes it up. */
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
