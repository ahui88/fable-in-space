// THE PIT BOSS — his belly gives everything back. His tongue is another matter: when it
// misses you, it sticks to the floor, and then it's a very long, very soft target.

import type { AttackData, SwingData } from "../../config/combatData";
import { MOVES, TOAD } from "../../config/trickData";
import { Color3, Vector3 } from "../../core/babylon";
import { LAYER } from "../../core/physics";
import type { Enemy } from "../../enemies/enemy";
import { Tongue } from "../../fx/trickKit";
import { flatDistance, inSweep } from "../targeting";
import { heading, Trick, type BladeTarget, type TrickHit, type TrickWorld } from "./trick";

const MOUTH = [0, 2.42, 0.42] as const;
const PINK = new Color3(0.95, 0.4, 0.5);

export class Toad extends Trick {
  private since = TOAD.every - 2.5;
  private asked = false;
  private second = false;
  /** Out of his mouth: how far it has to go, seconds since, and whether it's stuck there. */
  private out: { to: Vector3; time: number; stuck: boolean; caught: boolean } | null = null;
  private full = 0;
  private lastBack = -1;
  private readonly tongue: Tongue;

  constructor(w: TrickWorld, ones: Enemy[]) {
    super("toad", w, ones);
    this.tongue = new Tongue(this.kit);
  }

  protected think(dt: number): void {
    const e = this.ones[0];
    if (this.isOpen(e)) return;
    const { state } = e.brain;
    if (this.full > 0) {
      // That didn't agree with him.
      e.orders = { attack: null, goTo: e.position.clone() };
      this.full -= dt;
      if (this.full > 0) return;
      this.w.fx.blast(e.spot("head", ...MOUTH), 2.5, new Color3(0.7, 0.4, 1));
      this.w.sound("pop");
      this.open(e, undefined, "INDIGESTION");
      e.act = "asleep";
      return;
    }
    if (this.out) {
      this.out.time += dt;
      const { stuck, caught, time } = this.out;
      e.orders = { attack: null, goTo: e.position.clone() };
      if (time > (stuck ? TOAD.stuck : caught ? 0.3 : 0.22)) this.back(e);
      return;
    }
    this.since += dt;
    if (this.asked) {
      if (state === "windup") e.orders = { attack: null };
      else if (state === "chase" && e.orders.attack === null) this.asked = false;
      return;
    }
    const d = flatDistance(e.position, this.w.heroFeet);
    const due = this.since > TOAD.every || this.second;
    e.orders = {};
    if (!due || state !== "chase" || this.w.heroIsDown) return;
    if (d > TOAD.reach - 1 || !this.w.rays.isClear(e.center, this.w.heroFeet.add(new Vector3(0, 1.2, 0)), LAYER.world)) {
      e.orders = { attack: null }; // comes closer first
      return;
    }
    this.asked = true;
    e.orders = { attack: this.second ? MOVES.tongueAgain : MOVES.tongue };
  }

  attackBegan(e: Enemy, a: AttackData): boolean {
    if (a.name !== "tongue") return false;
    const way = heading(e.facing);
    const feet = this.w.heroFeet;
    // It flies low, along the floor in front of him. How far he spits depends on where you stood.
    const far = Math.min(TOAD.reach, Math.max(3, flatDistance(e.position, feet) + 1.2));
    const chest = e.position.add(new Vector3(0, 1, 0));
    const wall = this.w.rays.cast(chest, chest.add(way.scale(far)), LAYER.world);
    const length = wall ? Math.max(1.5, flatDistance(chest, wall.point) - 0.2) : far;
    const to = e.position.add(way.scale(length)).addInPlaceFromFloats(0, 0.14, 0);
    const side = feet.subtract(e.position);
    const along = side.x * way.x + side.z * way.z;
    const beside = Math.abs(side.x * way.z - side.z * way.x);
    const inReach = along > 0.3 && along < length + 0.5 && beside < TOAD.width && Math.abs(feet.y - e.position.y) < (this.w.heroOnGround ? 1.6 : 0.9);
    const result = inReach ? this.w.hurtHero(a.damage, e.position, false) : "missed";
    this.w.sound(result === "hit" ? "splash" : "zip");
    this.since = 0;
    const caught = result === "hit";
    if (caught) this.w.shoveHero(feet.add(way.scale(3)), TOAD.pull);
    // Later on he has a second one ready, and only that one sticks.
    const again = !caught && !this.second && this.isLate(e);
    this.second = again;
    this.out = { to: caught ? feet.add(new Vector3(0, 1.1, 0)) : to, time: 0, stuck: !caught && !again, caught };
    e.brain.finish();
    if (this.out.stuck) {
      e.act = "tongue";
      this.w.word(to.add(new Vector3(0, 0.9, 0)), "STUCK");
      this.w.fx.burst(to, PINK, 10, 4);
    }
    return true;
  }

  private back(e: Enemy): void {
    this.out = null;
    this.asked = false;
    e.act = null;
    e.orders = {};
  }

  /** Points along the tongue, from tip to mouth, where the blade gets at it. */
  private get points(): Vector3[] {
    const e = this.ones[0];
    if (!e || !this.out?.stuck) return [];
    const { to } = this.out;
    return [0, 0.15, 0.3, 0.45, 0.6, 0.75].map((t) => Vector3.Lerp(to, new Vector3(e.position.x, to.y, e.position.z), t));
  }

  bladeMeets(swing: SwingData, _id: number, feet: Vector3, facing: number): void {
    const e = this.ones[0];
    if (!e || !this.points.some((p) => inSweep(feet, facing, swing.reach, swing.arc, p, 0.35))) return;
    this.w.fx.burst(this.out!.to, PINK, 18, 7, 1.4);
    this.w.sound("heavyHit");
    this.out = null;
    this.asked = false;
    this.open(e);
    e.act = "asleep";
  }

  get bladeTargets(): BladeTarget[] {
    const feet = this.w.heroFeet;
    const near = this.points.sort((a, b) => flatDistance(a, feet) - flatDistance(b, feet))[0];
    return near ? [{ position: near }] : [];
  }

  protected refuses(e: Enemy, hit: TrickHit): boolean {
    if (this.full > 0) return false;
    const calm = this.time - this.lastBack < 0.35;
    if (!calm && !hit.byIntern) {
      this.lastBack = this.time;
      if (hit.how === "blade") this.w.shoveHero(e.position, 8);
      if (hit.how === "bolt") this.w.throwBack(e, hit.from, TOAD.back);
    }
    return true;
  }

  wellOpens(at: Vector3): boolean {
    const e = this.ones[0];
    if (!e || this.isOpen(e) || this.full > 0 || this.out || flatDistance(at, e.position) > TOAD.appetite || e.brain.state === "attack") return false;
    e.brain.finish();
    this.asked = false;
    this.full = TOAD.belch;
    e.act = "swallow";
    this.w.word(e.center.addInPlaceFromFloats(0, e.data.height / 2 + 0.3, 0), "GULP");
    this.w.sound("splash");
    return true;
  }

  protected draw(): void {
    const e = this.ones[0];
    if (!e || !this.out) return this.tongue.update(null, null);
    const mouth = e.spot("head", ...MOUTH);
    const { to, time, stuck } = this.out;
    const t = stuck ? Math.min(1, time / 0.08) : Math.min(1, time / 0.08, Math.max(0.05, (0.3 - time) / 0.1));
    this.tongue.update(mouth, Vector3.Lerp(mouth, to, t), stuck ? Math.min(1, Math.max(0, time - 0.08) / 0.15) : 0, this.time);
  }
}
