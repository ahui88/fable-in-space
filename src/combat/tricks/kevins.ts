// THE KEVINS — each signs off the other's damage. They come at you from both sides, and
// two people that busy never look where they're going.

import { KEVINS, MOVES } from "../../config/trickData";
import type { AttackData } from "../../config/combatData";
import { Color3, Vector3 } from "../../core/babylon";
import { LAYER } from "../../core/physics";
import type { Enemy } from "../../enemies/enemy";
import { Approval } from "../../fx/trickKit";
import { angleBetween, flatDistance, yawTo } from "../targeting";
import { heading, Trick, type TrickHit, type TrickWorld } from "./trick";

export class Kevins extends Trick {
  private readonly line: Approval;
  private charging = false;
  private waited = 0;
  private rest = 1.2;
  private untilLook = 0;
  private spots: [Vector3, Vector3] | null = null;
  /** Both caught in the same Gravity Well. */
  private heldTogether = false;

  constructor(w: TrickWorld, ones: Enemy[]) {
    super("kevins", w, ones);
    this.line = new Approval(this.kit);
  }

  protected think(dt: number): void {
    const [a, b] = this.ones;
    if (!b) {
      // Nobody left to sign. He panics.
      if (!this.isOpen(a)) {
        this.open(a, Infinity, "NOBODY TO SIGN");
        a.act = null;
        a.orders = {};
        a.brain.getUp();
        a.data.speed = this.data.enemy.speed! * KEVINS.panic;
      }
      return;
    }
    const held = a.caughtTicks > 0 && b.caughtTicks > 0;
    if (this.isOpen(a) || this.isOpen(b)) return void (this.heldTogether = false);
    if (this.heldTogether && !held) this.crash(a, b);
    this.heldTogether = held;
    if (held) return;

    if (this.charging) {
      const [x, y] = [a.brain, b.brain];
      for (const k of this.ones) if (k.brain.state !== "chase") k.orders.attack = null;
      const moving = x.state === "attack" || y.state === "attack";
      if (moving && flatDistance(a.position, b.position) < a.data.radius + b.data.radius + 0.5 && Math.abs(a.position.y - b.position.y) < 1.5) return this.crash(a, b);
      if ([x, y].every((k) => k.state === "chase" || k.state === "recover" || k.state === "stagger") && this.time > this.began + 0.3) {
        this.charging = false;
        this.rest = KEVINS.rest;
        this.waited = 0;
      }
      return;
    }

    // One on each side of him.
    this.untilLook -= dt;
    if (this.untilLook <= 0) {
      this.untilLook = 0.4;
      this.spots = this.bothSides(a, b);
    }
    const spots = this.spots;
    this.rest -= dt;
    this.waited += dt;
    this.ones.forEach((k, i) => {
      k.orders.goTo = spots?.[i];
      // Too close to ignore: a little paperwork first.
      k.orders.attack = flatDistance(k.position, this.w.heroFeet) < 2.3 && this.rest <= 0 && (this.waited < 3 || (this.waited > 12 && this.waited % 6 < 3)) ? undefined : null;
    });
    if (this.rest > 0 || this.w.heroIsDown || a.brain.state !== "chase" || b.brain.state !== "chase") return;
    const feet = this.w.heroFeet;
    const apart = angleBetween(yawTo(feet, a.position), yawTo(feet, b.position));
    // In a corner there's no room for both sides. Then they make do with what there is.
    const late = this.waited > KEVINS.waitAtMost;
    const near = this.ones.every((k) => flatDistance(k.position, feet) < 9 && flatDistance(k.position, feet) > (late ? 2.4 : 4));
    const enough = late ? 0.5 : 2.5;
    if (!near || apart < enough) return;
    this.charging = true;
    this.began = this.time;
    for (const k of this.ones) k.orders = { attack: MOVES.scuttle };
  }
  private began = 0;

  /** The best line through the hero with room at both ends. */
  private bothSides(a: Enemy, b: Enemy): [Vector3, Vector3] | null {
    const feet = this.w.heroFeet;
    const chest = feet.add(new Vector3(0, 1, 0));
    const room = (yaw: number): Vector3 => {
      const end = chest.add(heading(yaw).scale(KEVINS.stand + 0.8));
      const wall = this.w.rays.cast(chest, end, LAYER.world);
      const far = Math.min(KEVINS.stand, wall ? Math.max(0, flatDistance(chest, wall.point) - 0.9) : KEVINS.stand);
      return feet.add(heading(yaw).scale(far));
    };
    let best: [Vector3, Vector3] | null = null;
    let least = Infinity;
    const all = Array.from({ length: 16 }, (_, i) => room((i * Math.PI) / 8));
    for (let i = 0; i < 16; i++) for (const apart of [8, 7, 9, 5, 11, 3, 13]) {
      const [p, q] = [all[i], all[(i + apart) % 16]];
      const short = [p, q].reduce((n, x) => n + KEVINS.stand - flatDistance(feet, x), 0);
      const cost = flatDistance(a.position, p) + flatDistance(b.position, q) + short * 4 + Math.abs(8 - apart) * 3;
      if (cost < least) [least, best] = [cost, [p, q]];
    }
    return best;
  }

  private crash(a: Enemy, b: Enemy): void {
    this.charging = false;
    this.rest = KEVINS.rest;
    this.waited = 0;
    const middle = Vector3.Center(a.center, b.center);
    this.w.fx.blast(middle, 2, new Color3(1, 1, 1));
    this.w.sound("heavyHit");
    for (const [k, o] of [[a, b], [b, a]]) {
      this.open(k);
      k.act = "onBack";
      k.push(heading(yawTo(o.position, k.position)).scale(3));
    }
  }

  struck(e: Enemy, a: AttackData, result: "hit" | "parried"): void {
    if (a !== MOVES.scuttle || result !== "hit") return;
    // He did his part. The other one sees it and stops, too: no crash.
    for (const k of this.ones) k.brain.finish();
    this.w.word(e.center.addInPlaceFromFloats(0, 1.2, 0), "TEAMWORK");
  }

  protected refuses(_e: Enemy, _hit: TrickHit): boolean {
    this.line.pulse();
    return true;
  }

  gone(e: Enemy): void {
    super.gone(e);
    this.line.update(0, e.center, e.center, false);
  }

  protected draw(dt: number): void {
    const [a, b] = this.ones;
    if (a && b) this.line.update(dt, a.center, b.center, !this.isOpen(a) && !this.isOpen(b));
  }
}
