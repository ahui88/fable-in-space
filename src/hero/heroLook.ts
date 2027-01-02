// ─────────────────────────────────────────────────────────────────────────────
// HERO LOOK — shows on the hero what he has become: strong, old, holy, rotten.
//
// story/transformation.ts says how much of each. Here it turns into a body, colors,
// glowing lines, a halo or sparks. The body is only rebuilt when something changed.
// ─────────────────────────────────────────────────────────────────────────────

import { HERO_LOOK, type Look } from "../config/looks";
import { TRANSFORM } from "../config/transformData";
import { Color3, MeshBuilder, StandardMaterial, Vector3, type Mesh, type Scene } from "../core/babylon";
import { PBRMaterial } from "../core/babylonModels";
import type { Effects } from "../fx/effects";
import type { MarkStrength } from "../people/peopleModels";
import { realLook } from "../real/look";
import { mixColor, type Transformation } from "../story/transformation";
import type { HeroModel } from "./heroModel";

/** Clothes that replace the space suit. */
export type Outfit = "tuxedo" | "goldSuit";
export const OUTFITS: Record<Outfit, Partial<Look>> = {
  goldSuit: { loose: true, shirt: "#e8bd4a", trousers: "#c9982e", gloves: null, boots: "#4a1a34", trim: "#4a1a34", jacket: { color: "#f0c85a", sleeves: true }, extras: [] },
  tuxedo: { loose: true, shirt: "#f3f1ea", trousers: "#16171d", gloves: null, boots: "#101116", trim: "#16171d", extras: ["cummerbund"] },
};

const { colors } = TRANSFORM;
const RED = Color3.FromHexString(colors.evil.eyes);

export class HeroLook {
  private halo: Mesh;
  private haloMat: StandardMaterial;
  private last = "";
  private now: Transformation | null = null;
  private time = 0;
  private untilSpark = 1;

  constructor(scene: Scene, private readonly model: HeroModel, private readonly fx: Effects) {
    this.haloMat = new StandardMaterial("halo", scene);
    this.haloMat.disableLighting = true;
    this.haloMat.emissiveColor = Color3.FromHexString(colors.good.halo);
    this.halo = MeshBuilder.CreateTorus("halo", { diameter: 0.32, thickness: 0.026, tessellation: 36 }, scene);
    this.halo.material = this.haloMat;
    this.halo.position.set(0.02, 2.0, -0.05);
    this.halo.rotation.set(-0.5, 0, 0.2); // slightly crooked, as promised, and leaning back so you see it from behind
    model.person.attach(this.halo, "Head");
    this.halo.setEnabled(false);
  }

  /**
   * @param outfit clothes instead of the space suit
   * @param hat there's no room for horns
   */
  apply(t: Transformation, outfit: Outfit | null, hat: boolean): void {
    this.model.real.soon(() => this.model.real.change?.apply(t, outfit));
    // Coarse steps, so a small good deed doesn't rebuild the whole body.
    const steps = (n: number) => Math.round(n * 10) / 10;
    const key = JSON.stringify([steps(t.build), t.years, steps(t.good), steps(t.evil), t.good > 0.25, t.evil > 0.25, t.evil > 0.4, steps(t.trees.will), steps(t.trees.skill), outfit, hat]);
    if (key === this.last) return;
    this.last = key;
    this.now = t;
    const base: Look = { ...HERO_LOOK, ...(outfit ? OUTFITS[outfit] : {}) };
    const side = t.good > 0 ? colors.good : colors.evil;
    const tint = Math.max(t.good, t.evil);
    const gear = mixColor(mixColor(base.boots, colors.skill, t.trees.skill), side.gear, tint);
    const look: Look = {
      ...base,
      build: t.build,
      age: t.old * 0.85,
      tall: t.tall,
      beard: t.beard,
      hairColor: mixColor(base.hairColor, colors.gray, t.gray),
      skin: t.evil > 0 ? mixColor(base.skin, colors.evil.skin, t.evil * 0.55) : base.skin,
      // A tuxedo stays a tuxedo, whatever you've done in it.
      ...(outfit ? {} : { shirt: mixColor(base.shirt, side.suit, tint), trousers: mixColor(base.trousers, side.suit, tint), trim: mixColor(base.trim, side.trim, tint), gloves: gear, boots: gear }),
    };
    const marks: MarkStrength = {
      power: t.trees.will > 0 ? 0.35 + 0.65 * t.trees.will : 0,
      veins: t.evil,
      wrinkles: t.old,
      glow: t.evil > 0.25 ? colors.evil.marks : t.good > 0.25 ? colors.good.marks : colors.neutral.marks,
    };
    this.model.person.restyle(look, marks);
    this.model.wear("shards", t.evil > 0.4);
    this.model.wear("horns", t.evil > 0.4 && !hat);
    this.model.wear("bowTie", outfit !== null);
    this.model.wear("pouches", outfit === null);
    this.lightEyes(t);
    this.hasHalo = t.good > 0.25;
  }
  private hasHalo = false;

  /** Every frame: the halo flickers, the corruption sparks. */
  update(dt: number): void {
    if (!this.now) return;
    this.time += dt;
    const isLifelike = realLook.on && this.model.real.isReady; // stars instead of a halo, cracks instead of sparks
    this.halo.setEnabled(this.hasHalo && !isLifelike);
    if (this.now.good > 0.25) {
      // Cheap hologram: steady, with a hiccup now and then.
      const hiccup = Math.sin(this.time * 1.7) * Math.sin(this.time * 0.63) > 0.86 && Math.sin(this.time * 55) > 0;
      this.haloMat.alpha = hiccup ? 0.15 : 0.55 + 0.3 * this.now.good + 0.06 * Math.sin(this.time * 9);
    }
    if (this.now.evil > 0.4 && !isLifelike) {
      this.untilSpark -= dt;
      if (this.untilSpark <= 0) {
        this.untilSpark = 0.5 + Math.random() * 2.2;
        const side = Math.random() < 0.5 ? "clavicle_l" : "clavicle_r";
        const bone = this.model.person.bones.find((b) => b.name === side);
        if (bone) this.fx.burst(bone.getAbsolutePosition().add(new Vector3(0, 0.14, 0)), RED, 3, 1.8, 0.35);
      }
    }
  }

  private lightEyes(t: Transformation): void {
    const eyes = this.model.person.meshes.find((m) => m.name.startsWith("Eyes"));
    const mat = eyes?.material;
    if (!eyes || !(mat instanceof PBRMaterial)) return;
    const shines = Math.max(t.good * 0.55, t.evil) > 0.12;
    mat.emissiveColor = shines ? Color3.FromHexString(t.evil > 0 ? colors.evil.eyes : colors.good.eyes).scale(Math.max(t.good * 0.55, t.evil)) : Color3.Black();
    eyes.metadata = { dark: !shines };
  }
}
