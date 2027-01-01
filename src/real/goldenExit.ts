// ─────────────────────────────────────────────────────────────────────────────
// GOLDEN EXIT — the lifelike casino by its lake: shapes and baked light from scripts/casino/,
// water from water.ts, a floor that mirrors, and the light of a violet night.
//
// world/casino.ts still says where things are and what you bump into. This lays itself over it,
// and steps aside when you press B.
// ─────────────────────────────────────────────────────────────────────────────

import { LAKE_AIR, LAKE_LIGHT } from "../config/lakeData";
import { VIEWS } from "../config/viewData";
import { Color3, type Mesh, Plane, PointLight, Vector3, type AbstractMesh, type Scene } from "../core/babylon";
import { MirrorTexture } from "../core/babylonModels";
import type { Film } from "../look/film";
import { cloudy, film as shared } from "../look/skies";
import { loadBuilt, type Built, type Shine } from "../world/built";
import type { Casino } from "../world/casino";
import type { Lighting, Place } from "../world/place";
import { realLook } from "./look";
import { setPeopleDetail } from "./skin";
import { Water, type Mirrored } from "./water";

/** Nobody sees these in the floor. */
const FLAT = new Set(["built casino floor", "built casino carpet", "sand", "carpet", "pit", "roulette", "pool", "water drops", "water mist"]);

export class GoldenExit {
  private built: Built | null = null;
  private water: Water | null = null;
  private casino: Casino | null = null;
  private isAsked = false;
  private isOn = false;
  private ending = "";
  private mirror: MirrorTexture | null = null;
  private readonly mirrored: Mirrored = { texture: null, strength: 0 };
  private readonly shine: Shine;
  private readonly lamps: PointLight[] = [];
  private dice: Mesh[] = [];
  private detail: Film["graphics"] | null = null;
  /** The switch in the preview's panel. */
  wantsMirror = true;

  constructor(private readonly scene: Scene, private readonly lighting: Lighting, private readonly film: Film, private readonly tint: () => number) {
    this.shine = { mirror: cloudy(scene), strength: 0 };
    for (let i = 0; i < 2; i++) {
      const l = new PointLight(`casino lamp ${i}`, new Vector3(0, -50, 0), scene);
      l.diffuse = l.specular = new Color3(...LAKE_LIGHT.lamp);
      l.range = LAKE_LIGHT.range;
      l.intensity = 0;
      l.renderPriority = 9;
      l.setEnabled(false); // elsewhere they'd take the place of lights that matter
      this.lamps.push(l);
    }
  }

  get isReady(): boolean {
    return this.built !== null;
  }
  get isShown(): boolean {
    return this.isOn;
  }

  /** @param here where you are, or null on your way */
  update(dt: number, here: Place | null, hero: Vector3, isFighting: boolean): void {
    const isHere = here?.id === "casino";
    if (isHere) {
      this.casino = here as Casino;
      void this.load();
    }
    const on = isHere && realLook.on && this.isReady;
    if (on !== this.isOn) this.turn(on, isHere);
    if (!on || !this.built) return;
    if (this.detail !== this.film.graphics) this.setDetail();
    this.light(hero);
    this.water?.update(dt, isFighting);
    this.decorate(dt);
  }

  private async load(): Promise<void> {
    if (this.isAsked || !this.casino) return;
    this.isAsked = true;
    const { scene } = this;
    const { lake } = this.casino;
    try {
      const built = await loadBuilt(scene, "casino", lake.origin, LAKE_LIGHT.lamp, () => false, this.film.graphics === "light", this.tint, {
        set: "casino", isThin: (p) => p === "leaves", isLamp: (p) => p === "lit", shine: this.shine,
      });
      built.glow.outside.lamps = LAKE_LIGHT.lamps;
      built.glow.outside.sky = LAKE_LIGHT.sky;
      const water = new Water(scene, lake.origin, this.mirrored);
      const die = built.parts.get("die") as Mesh;
      for (const [name, m] of built.parts) {
        if (name.startsWith("bills")) {
          m.computeWorldMatrix(true);
          water.glass(m);
        }
        if (name !== "gate" && name !== "die") m.freezeWorldMatrix();
      }
      this.dice = lake.dice.map((d) => {
        const copy = die.clone("lifelike die", d);
        copy.position.setAll(0);
        copy.setEnabled(false);
        this.lighting.shadows.addShadowCaster(copy);
        return copy;
      });
      die.setEnabled(false);
      // Walls and tables have their lamplight in the baked pictures. Only the moon falls on them for real.
      const mine: AbstractMesh[] = [...built.parts.values(), ...this.dice];
      for (const l of scene.lights) if (l.name !== "sun") l.excludedMeshes = [...l.excludedMeshes, ...mine];
      this.water = water;
      this.built = built;
    } catch (e) {
      console.warn("The lifelike casino didn't load", e);
    }
  }

  private turn(on: boolean, isHere: boolean): void {
    this.isOn = on;
    const { built, water, casino } = this;
    if (!built || !casino) return;
    casino.lake.veil(on);
    built.root.setEnabled(on);
    water?.show(on);
    for (const d of this.dice) d.setEnabled(on);
    for (const l of this.lamps) l.setEnabled(on);
    if (on) {
      this.film.setHalo(LAKE_LIGHT.halo);
      this.lighting.set(LAKE_AIR);
      this.lighting.again(); // the sky, too
      this.ending = "";
      this.setDetail();
      return;
    }
    for (const l of this.lamps) l.intensity = 0;
    this.dropMirror();
    this.detail = null;
    this.film.setHalo();
    this.film.again();
    if (isHere) this.lighting.set(casino.air);
    this.lighting.again();

  }

  private setDetail(): void {
    this.detail = this.film.graphics;
    void setPeopleDetail(this.detail);
    this.setMirror(this.wantsMirror);
  }

  /** A second look at everything, from under the floor. Full graphics: people too, and sharper. Light: none. */
  setMirror(wanted: boolean): void {
    this.wantsMirror = wanted;
    this.dropMirror();
    if (!wanted || !this.isOn || this.film.graphics === "light") return;
    const { scene } = this;
    const isFull = this.film.graphics === "full";
    const m = new MirrorTexture("casino mirror", { ratio: isFull ? 0.6 : 0.4 }, scene, true, 2);
    m.mirrorPlane = new Plane(0, -1, 0, 0.012);
    const water = new Set<AbstractMesh>(this.water?.mirrored);
    const parts = new Set<AbstractMesh>(this.built?.parts.values());
const isFar = (name: string) => name === "sky" || name.startsWith("violet moon") || name.startsWith("casino moon");
    m.renderListPredicate = (mesh) => mesh.isVisible && !FLAT.has(mesh.name) && (isFull || parts.has(mesh) || water.has(mesh) || isFar(mesh.name) || mesh.name === "wheel of rules");
    m.renderParticles = false;
    scene.customRenderTargets.push(m);
    this.mirror = m;
    this.mirrored.texture = this.shine.mirror = m;
    this.mirrored.strength = this.shine.strength = 1;
  }

  private dropMirror(): void {
    if (!this.mirror) return;
    const list = this.scene.customRenderTargets;
    list.splice(list.indexOf(this.mirror), 1);
    this.shine.mirror = cloudy(this.scene);
    this.mirrored.texture = null;
    this.mirrored.strength = this.shine.strength = 0;
    this.mirror.dispose();
    this.mirror = null;
  }

  private light(hero: Vector3): void {
    const ip = this.scene.imageProcessingConfiguration;
    const [v, plain] = [this.film.seen ?? VIEWS.plain, VIEWS.plain];
    const bright = Math.round(LAKE_LIGHT.exposure * (v.exposure / plain.exposure) * 50) / 50;
    const contrast = Math.round(LAKE_LIGHT.contrast * (v.contrast / plain.contrast) * 50) / 50;
    if (Math.abs(ip.exposure - bright) > 0.001) ip.exposure = shared.exposure = bright;
    if (Math.abs(ip.contrast - contrast) > 0.001) ip.contrast = shared.contrast = contrast;
    if (ip.colorCurves) ip.colorCurves.globalSaturation = LAKE_LIGHT.saturation + v.saturation - plain.saturation;
    const { origin } = (this.casino as Casino).lake;
    const near = LAKE_LIGHT.spots.map((p) => ({ p, d: Math.hypot(p[0] + origin.x - hero.x, p[2] + origin.z - hero.z) })).sort((a, b) => a.d - b.d);
    this.lamps.forEach((l, i) => {
      const { p, d } = near[i];
      l.position.set(p[0] + origin.x, p[1], p[2] + origin.z);
      l.intensity = p[3] * Math.min(1, Math.max(0, (near[this.lamps.length].d - d) / 2.5 + (i === 0 ? 0.35 : 0))); // fades out before another takes its place
    });
  }

  /** What the story changes: the banner, and the gate that sinks into the ground. */
  private decorate(dt: number): void {
    const { built, casino } = this;
    if (!built || !casino) return;
    const ending = casino.lake.ending();
    if (ending !== this.ending) {
      this.ending = ending;
      for (const [name, m] of built.parts) if (name.startsWith("end ")) m.setEnabled(name === `end ${ending}`);
    }
    const gate = built.parts.get("gate");
    if (!gate) return;
    const to = casino.lake.isGateOpen() ? -5.2 : 0;
    const step = (to < gate.position.y ? 3.4 : 7) * dt;
    gate.position.y += Math.max(-step, Math.min(step, to - gate.position.y));
    const shows = gate.position.y > -5.1;
    if (gate.isEnabled(false) !== shows) gate.setEnabled(shows);
  }
}
