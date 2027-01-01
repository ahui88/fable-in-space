// THE FORMER EMPLOYEE OF THE MONTH — he turns off the lights. In the dark there are desk
// lamps, and only one of them has somebody under it.

import type { SwingData } from "../../config/combatData";
import { EMPLOYEE, MOVES } from "../../config/trickData";
import { Color3, Vector3 } from "../../core/babylon";
import { LAYER } from "../../core/physics";
import type { Enemy } from "../../enemies/enemy";
import { Dark, Lamp, softLight } from "../../fx/trickKit";
import { flatDistance, inSweep, lineHitsCapsule, yawTo } from "../targeting";
import { heading, Trick, type TrickHit, type TrickWorld } from "./trick";

/** His own lamp hangs here on the model: over his face. */
const LURE = [0, 2.95, 0.44] as const;
const WARM = new Color3(1, 0.8, 0.45);

interface Decoy {
  lamp: Lamp;
  at: Vector3;
  on: boolean;
}

export class Employee extends Trick {
  private isDark = false;
  private left = EMPLOYEE.light * 0.6;
  private untilBite = 0;
  private turn = 0;
  private way = 1;
  private nervous = 0;
  /** Seconds his own lamp has been out of sight. That wouldn't be fair. */
  private unseen = 0;
  private untilNew = 0;
  private readonly dark: Dark;
  private readonly mine: Lamp;
  private readonly decoys: Decoy[];

  constructor(w: TrickWorld, ones: Enemy[]) {
    super("employee", w, ones);
    this.dark = new Dark(this.kit);
    const light = softLight(this.kit);
    this.mine = new Lamp(this.kit, light);
    this.mine.root.onDisposeObservable.add(() => light.dispose());
    this.decoys = Array.from({ length: EMPLOYEE.lampsLate - 1 }, () => ({ lamp: new Lamp(this.kit, light), at: new Vector3(), on: false }));
  }

  get hides(): boolean {
    return this.isDark;
  }

  protected think(dt: number): void {
    const e = this.ones[0];
    if (this.isOpen(e)) return;
    this.left -= dt;
    const { state } = e.brain;
    if (!this.isDark) {
      e.orders = {};
      if (this.left <= 0 && state === "chase" && !this.w.heroIsDown) this.lightsOut(e);
      return;
    }
    if (this.left <= 0 && state === "chase") return this.lightsOn();
    this.turn += this.way * EMPLOYEE.drift * dt;
    const sees = this.w.rays.isClear(this.w.heroFeet.add(new Vector3(0, 1.5, 0)), e.spot("head", ...LURE), LAYER.world);
    this.unseen = sees ? 0 : this.unseen + dt;
    if (this.unseen > 1) {
      this.unseen = -1.5;
      this.turn += Math.PI / 3;
    }
    // There's always another lamp where that one came from.
    if (this.untilNew > 0 && (this.untilNew -= dt) <= 0) this.hangUp(1);
    // He and the lamps share one circle around the hero, evenly spread.
    const lit = this.decoys.filter((d) => d.on);
    const spots = this.decoys.length + 1;
    if (state === "chase") {
      e.orders = { attack: null, goTo: this.place(0, spots) };
      this.untilBite -= dt;
      if (this.untilBite <= 0) this.bite(e);
    } else if (state === "windup") e.orders = { attack: null };
    this.nervous = state === "windup" ? 1 : state === "attack" ? 1 : 0;
    for (const d of lit) {
      const goal = this.place(this.decoys.indexOf(d) + 1, spots);
      const step = goal.subtract(d.at);
      step.y = 0;
      const far = step.length();
      if (far > 0.05) d.at.addInPlace(step.scaleInPlace(Math.min(1, (e.data.speed * 0.8 * dt) / far)));
    }
  }

  private place(i: number, of: number): Vector3 {
    const feet = this.w.heroFeet;
    const yaw = this.turn + (i * Math.PI * 2) / of;
    const from = feet.add(new Vector3(0, 1.2, 0));
    const wall = this.w.rays.cast(from, from.add(heading(yaw).scale(EMPLOYEE.ring + 1)), LAYER.world);
    return feet.add(heading(yaw).scale(Math.min(EMPLOYEE.ring, wall ? Math.max(1.5, flatDistance(from, wall.point) - 1) : EMPLOYEE.ring)));
  }

  private lightsOut(e: Enemy): void {
    this.isDark = true;
    this.left = EMPLOYEE.dark;
    this.untilBite = EMPLOYEE.biteEvery;
    this.way = Math.random() < 0.5 ? 1 : -1;
    this.turn = yawTo(this.w.heroFeet, e.position);
    this.unseen = this.untilNew = 0;
    for (const d of this.decoys) d.on = false;
    this.hangUp((this.isLate(e) ? EMPLOYEE.lampsLate : EMPLOYEE.lamps) - 1);
    this.w.sound("well");
  }

  /** Never the same lamps on the same sides of him. */
  private hangUp(many: number): void {
    const free = this.decoys.filter((d) => !d.on).sort(() => Math.random() - 0.5);
    for (const d of free.slice(0, many)) {
      d.on = true;
      d.at.copyFrom(this.place(this.decoys.indexOf(d) + 1, this.decoys.length + 1));
    }
  }

  private lightsOn(): void {
    this.isDark = false;
    this.left = EMPLOYEE.light;
    for (const d of this.decoys) d.on = false;
    this.w.sound("wellReady");
  }

  private bite(e: Enemy, windup = MOVES.bite.windup, extra = 0): void {
    this.untilBite = EMPLOYEE.biteEvery;
    e.orders = { attack: { ...MOVES.bite, windup, damage: MOVES.bite.damage + extra } };
    this.w.sound("bark");
  }

  private found(e: Enemy): void {
    this.lightsOn();
    this.open(e);
    e.act = null; // he just stands there, blinded: the stagger is enough
  }

  protected refuses(e: Enemy, hit: TrickHit): boolean {
    if (!this.isDark || hit.byIntern || hit.how === "well") return true;
    this.found(e);
    return false;
  }

  struck(e: Enemy, _a: unknown, result: "hit" | "parried"): void {
    if (this.isDark && result === "parried") this.found(e);
  }

  private pop(d: Decoy): void {
    d.on = false;
    const e = this.ones[0];
    const at = this.bulbOf(d);
    this.w.fx.burst(at, WARM, 14, 7);
    this.w.sound("clang");
    this.w.word(at, "JUST A LAMP");
    if (e && e.brain.state === "chase") this.bite(e, 0.7, EMPLOYEE.wrong);
    this.untilNew = EMPLOYEE.again;
  }

  private bulbOf(d: Decoy): Vector3 {
    const e = this.ones[0];
    return d.at.add(new Vector3(0, LURE[1] * ((e?.data.height ?? 2.9) / 2.9), 0));
  }

  boltMeets(from: Vector3, to: Vector3, _worth: number, byIntern: boolean): Vector3 | null {
    if (!this.isDark) return null;
    let best: { t: number; d: Decoy } | null = null;
    for (const d of this.decoys) {
      if (!d.on) continue;
      const s = EMPLOYEE.lampSize;
      const t = lineHitsCapsule(from, to, this.bulbOf(d).addInPlaceFromFloats(0, -s, 0), s * 2, s);
      if (t !== null && (!best || t < best.t)) best = { t, d };
    }
    if (!best || byIntern) return null;
    this.pop(best.d);
    return Vector3.Lerp(from, to, best.t);
  }

  bladeMeets(swing: SwingData, _id: number, feet: Vector3, facing: number): void {
    if (!this.isDark) return;
    for (const d of this.decoys) if (d.on && inSweep(feet, facing, swing.reach, swing.arc, d.at, 0.5)) this.pop(d);
  }

  get bladeTargets() {
    const e = this.ones[0];
    if (!this.isDark || !e) return [];
    return [{ position: e.position }, ...this.decoys.filter((d) => d.on).map((d) => ({ position: d.at }))];
  }

  get aimSpots(): Vector3[] | null {
    const e = this.ones[0];
    if (!this.isDark || !e) return null;
    return [e.spot("head", ...LURE), ...this.decoys.filter((d) => d.on).map((d) => this.bulbOf(d))];
  }

  protected draw(dt: number): void {
    const e = this.ones[0];
    this.dark.update(dt, this.isDark && !!e, this.w.heroFeet.add(new Vector3(0, 1.2, 0)));
    const show = this.dark.isNight && !!e;
    this.mine.show(show);
    if (e && show) this.mine.update(dt, e.spot("head", ...LURE), e.facing, 1, this.nervous);
    this.decoys.forEach((d, i) => {
      d.lamp.show(show && d.on);
      if (show && d.on) d.lamp.update(dt, this.bulbOf(d), yawTo(d.at, this.w.heroFeet) + i * 0.05, 0, 0);
    });
  }
}
