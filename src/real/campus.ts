// ─────────────────────────────────────────────────────────────────────────────
// CAMPUS — the lifelike Head Office: shapes and baked light from scripts/campus/, a floor
// that mirrors, and a sky without a care.
//
// world/headOffice.ts still says where things are and what you bump into. This lays itself
// over it, and steps aside when you press B.
// ─────────────────────────────────────────────────────────────────────────────

import { CAMPUS_AIR, CAMPUS_LIGHT } from "../config/campusData";
import { VIEWS } from "../config/viewData";
import type { AbstractMesh, Scene, Vector3 } from "../core/babylon";
import type { Film } from "../look/film";
import { film as shared } from "../look/skies";
import { loadBuilt, type Built } from "../world/built";
import { OFFICE_AT, type HeadOffice } from "../world/headOffice";
import type { Lighting, Place } from "../world/place";
import { FloorMirror } from "./floorMirror";
import { realLook } from "./look";
import { setPeopleDetail } from "./skin";

/** Which part shows when, as the story has it. */
const STORY: Record<string, string> = { emptyChair: "emptyChair", "end close": "close", "end chair": "chair", "end loop": "loop", "end nan": "nan", view: "view" };

export class Campus {
  private built: Built | null = null;
  private office: HeadOffice | null = null;
  private isAsked = false;
  private isOn = false;
  private aboard = 0;
  private readonly mirror: FloorMirror;
  private parts = new Set<AbstractMesh>();
  private detail: Film["graphics"] | null = null;
  wantsMirror = true;

  constructor(private readonly scene: Scene, private readonly lighting: Lighting, private readonly film: Film, private readonly tint: () => number) {
    this.mirror = new FloorMirror(scene, "campus mirror", (m, isFull) => m.name !== "built campus floor" && (isFull || this.parts.has(m) || m.name === "sky"));
  }

  get isReady(): boolean {
    return this.built !== null;
  }
  get isShown(): boolean {
    return this.isOn;
  }
  /** What the floor does now, for the panel. */
  get floor(): string {
    return this.film.graphics === "light" ? "can't reflect on Light graphics" : this.mirror.isOn ? "reflects" : "doesn't reflect";
  }

  /** @param here where you are, or null on your way */
  update(here: Place | null, hero: Vector3): void {
    const isHere = here?.id === "office";
    if (isHere) this.office = here as HeadOffice;
    // On the ship, the ship comes first
    this.aboard = here?.id === "ship" ? this.aboard + 1 : 0;
    if (isHere || this.aboard > 600) void this.load();
    const on = isHere && realLook.on && this.isReady;
    if (on !== this.isOn) this.turn(on, isHere);
    if (!on || !this.built) return;
    if (this.detail !== this.film.graphics) this.setDetail();
    this.light(hero);
    for (const [part, group] of Object.entries(STORY)) {
      const [m, shows] = [this.built.parts.get(part), this.office?.campus.isShown(group) ?? false];
      if (m && m.isEnabled(false) !== shows) m.setEnabled(shows);
    }
  }

  /** Start fetching it. Early is good: behind the title screen, if that's where the saved game is, or on the ship. */
  async load(): Promise<void> {
    if (this.isAsked) return;
    this.isAsked = true;
    try {
      const built = await loadBuilt(this.scene, "campus", OFFICE_AT, CAMPUS_LIGHT.lamp, () => false, this.film.graphics === "light", this.tint, {
        set: "campus", isThin: (p) => p === "leaves", isLamp: (p) => p === "lit", shine: this.mirror.shine,
      });
      built.glow.outside.lamps = CAMPUS_LIGHT.lamps;
      built.glow.outside.sky = CAMPUS_LIGHT.sky;
      const meshes = [...built.parts.values()];
      for (const m of meshes) m.freezeWorldMatrix();
      // Their lamplight is baked in. Only the soft light from above falls on them for real
      for (const l of this.scene.lights) if (l.name !== "sun") l.excludedMeshes = [...l.excludedMeshes, ...meshes];
      this.parts = new Set(meshes);
      this.built = built;
    } catch (e) {
      console.warn("The lifelike Head Office didn't load", e);
    }
  }

  private turn(on: boolean, isHere: boolean): void {
    const { built, office } = this;
    if (!built || !office) return;
    this.isOn = on;
    office.campus.veil(on);
    built.root.setEnabled(on);
    if (on) {
      this.film.setHalo(CAMPUS_LIGHT.halo);
      this.lighting.set(CAMPUS_AIR);
      this.lighting.again(); // the sky, too
      this.setDetail();
      return;
    }
    this.mirror.drop();
    this.detail = null;
    this.film.setHalo();
    this.film.again();
    if (isHere) this.lighting.set(office.air);
    this.lighting.again();
  }

  private setDetail(): void {
    this.detail = this.film.graphics;
    void setPeopleDetail(this.detail);
    this.setMirror(this.wantsMirror);
  }

  setMirror(wanted: boolean): void {
    this.wantsMirror = wanted;
    if (this.isOn) this.mirror.set(wanted, this.film.graphics);
  }

  private light(hero: Vector3): void {
    const ip = this.scene.imageProcessingConfiguration;
    const [v, plain] = [this.film.seen ?? VIEWS.plain, VIEWS.plain];
    const near = (x: number) => Math.round(x * 50) / 50;
    const [bright, contrast] = [near(CAMPUS_LIGHT.exposure * (v.exposure / plain.exposure)), near(CAMPUS_LIGHT.contrast * (v.contrast / plain.contrast))];
    if (Math.abs(ip.exposure - bright) > 0.001) ip.exposure = shared.exposure = bright;
    if (Math.abs(ip.contrast - contrast) > 0.001) ip.contrast = shared.contrast = contrast;
    if (ip.colorCurves) ip.colorCurves.globalSaturation = CAMPUS_LIGHT.saturation + v.saturation - plain.saturation;
    // Out there the sun shines. In here it's the ceiling
    const { sun, door, over } = CAMPUS_LIGHT.outside;
    const out = Math.min(1, Math.max(0, (door - hero.z) / over + 0.5));
    this.lighting.sun.intensity = this.lighting.sunSet * (1 + out * (sun / CAMPUS_AIR.sun.strength - 1));
  }
}
