// ─────────────────────────────────────────────────────────────────────────────
// HERO CHANGE — the lifelike hero becomes what he has done.
//
// hero/heroLook.ts does this for today's look. Both get the same Transformation
// (story/transformation.ts), so they can't disagree. The skin is in heroSkin.ts.
// ─────────────────────────────────────────────────────────────────────────────

import { SCARS, type Scar } from "../config/looks";
import { Color3, type Mesh, type Scene } from "../core/babylon";
import type { PBRMaterial } from "../core/babylonModels";
import { clamp } from "../core/math";
import type { Outfit } from "../hero/heroLook";
import type { Transformation } from "../story/transformation";
import type { RealBody } from "./body";
import { heroState, suitMaterials } from "./heroSkin";
import { Rating } from "./rating";
import { trial } from "./trial";

/** How fast he becomes what he is: he shouldn't pop into old age when a panel closes. */
const PACE = 0.9;
const SUITS: Record<Outfit, "tux" | "gold"> = { tuxedo: "tux", goldSuit: "gold" };
const BROWN = Color3.FromInts(84, 63, 50);
const GRAY = Color3.FromInts(206, 199, 186);

export class HeroChange {
  private scars = new Set<Scar>();
  private outfit: Outfit | null = null;
  private suits = new Map<Outfit, { isReady: boolean }>();
  private goal = { old: 0, gray: 0, good: 0, evil: 0, will: 0, skill: 0, build: 0, beard: 0, long: 0 };
  private now = { ...this.goal };
  private isFirst = true;
  private sorted = "";
  private readonly rating: Rating;

  constructor(private readonly body: RealBody, private readonly mats: Map<string, PBRMaterial>, private readonly scene: Scene) {
    this.rating = new Rating(scene, body.bone("Head"));
  }

  addScar(scar: Scar): void {
    this.scars.add(scar);
    this.sort();
  }

  apply(t: Transformation, outfit: Outfit | null): void {
    this.goal = {
      old: t.old, gray: t.gray, good: t.good, evil: t.evil, will: t.trees.will, skill: t.trees.skill, build: t.build,
      // It comes by itself at fifty, and is as long as it gets at seventy.
      beard: t.beard ? 1 : 0, long: clamp((t.years - 51) / 16, 0, 1),
    };
    this.outfit = outfit;
    this.rating.set(t.good, t.evil);
    if (outfit && !this.suits.has(outfit)) this.fetch(outfit);
    this.sort();
  }

  /** Where the next ceiling is above him: his rating shouldn't stick out of the roof. */
  set roof(height: number) {
    this.rating.roof = height;
  }

  /** Every drawn frame. */
  update(dt: number, isShown: boolean, isCalm: boolean): void {
    heroState.seconds += dt;
    this.rating.update(dt, isShown, isCalm);
    const { now, goal, body } = this;
    let isMoving = this.isFirst;
    for (const k of Object.keys(goal) as (keyof typeof goal)[]) {
      const far = goal[k] - now[k];
      if (far === 0) continue;
      isMoving = true;
      now[k] = this.isFirst || Math.abs(far) < 0.002 ? goal[k] : now[k] + far * (1 - Math.exp(-dt / PACE));
    }
    if (!isMoving) return;
    this.isFirst = false;
    Object.assign(heroState, { old: now.old, gray: now.gray, good: now.good, evil: now.evil, will: now.will, skill: now.skill });
    body.shape("Old", now.old);
    body.shape("Strong", Math.max(0, now.build));
    body.shape("Lean", Math.max(0, -now.build));
    body.shape("Long", now.long);
    const beard = this.mats.get("beard");
    if (beard) beard.albedoColor = Color3.Lerp(BROWN, GRAY, now.gray).toLinearSpace();
    this.sort();
  }

  private fetch(outfit: Outfit): void {
    const suit = { isReady: false };
    this.suits.set(outfit, suit);
    const name = SUITS[outfit];
    const mats = suitMaterials(name, this.mats, this.scene);
    this.body.dress();
    this.sorted = ""; // that also gave him back the hand he was born with
    // In his old clothes until the new ones are here
    const wait = () => {
      if (!mats.every((m) => m.getActiveTextures().every((t) => t.isReady()))) return void setTimeout(wait, 100);
      suit.isReady = true;
      this.sort();
    };
    wait();
  }

  /** What's on and what's off. */
  private sort(): void {
    const suit = this.outfit && this.suits.get(this.outfit)?.isReady ? SUITS[this.outfit] : null;
    const mine = trial.parts === null ? this.scars : new Set(SCARS.slice(0, trial.parts));
    const has = (s: Scar) => mine.has(s);
    [heroState.scar, heroState.scars] = [has("cheek") ? 1 : 0, has("arm") ? 1 : 0];
    const key = JSON.stringify([suit, [...mine], this.now.beard > 0.5]);
    if (key === this.sorted) return;
    this.sorted = key;
    const on: Record<string, boolean> = {
      body: !suit, bodyHandL: !suit, bodySleeveL: !suit && !has("arm"),
      bow: suit === "tux",
      beard: this.now.beard > 0.5,
      "mark eye": has("eye"),
      "mark arm": has("arm") && !suit, // under the sleeve
      "mark shoulder": has("shoulder") && !suit,
      "mark jaw": has("jaw"),
      "mark ear": has("ear"), "glow ear": has("ear"),
    };
    for (const s of Object.values(SUITS)) for (const part of ["", "HandL", "HandR"]) on[s + part] = suit === s;
    this.body.setOff(new Set(Object.keys(on).filter((k) => !on[k])));
    const give = (part: string, material: string) => {
      const m = this.mats.get(material);
      if (m) for (const mesh of this.body.part(part)) mesh.material = m;
    };
    give("eyeL", has("eye") ? "robotEye" : "eyeL");
    for (const p of ["bodyHandL", "tuxHandL", "goldHandL"]) give(p, has("arm") ? "steelHand" : p);
  }
}
export type Part = Mesh;
