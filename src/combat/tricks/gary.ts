// GARY FROM ACCOUNTING — everything you do to his shell is filed. Then he pays you back,
// as a disc. Parry that, and he lies on his back.

import type { AttackData } from "../../config/combatData";
import { GARY, MOVES } from "../../config/trickData";
import { Color3, Vector3 } from "../../core/babylon";
import type { Enemy } from "../../enemies/enemy";
import { Receipts, SpinRim } from "../../fx/trickKit";
import { angleBetween, flatDistance, yawTo } from "../targeting";
import { heading, Trick, type TrickHit, type TrickWorld } from "./trick";

export class Gary extends Trick {
  private receipts = 0;
  private since = 0;
  private lastFiled = -1;
  private spin: { yaw: number; bounces: number; last: Vector3; stuck: number; cued: boolean } | null = null;
  private asked = false;
  private cuedEarly = false;
  private readonly papers: Receipts;
  private readonly rim: SpinRim;

  constructor(w: TrickWorld, ones: Enemy[]) {
    super("gary", w, ones);
    this.papers = new Receipts(this.kit, ones[0].anchor, GARY.receipts);
    this.rim = new SpinRim(this.kit);
  }

  protected think(dt: number): void {
    const e = this.ones[0];
    if (this.isOpen(e)) return;
    const { state } = e.brain;
    if (this.asked) {
      if (state === "windup") e.orders = { attack: null };
      if (state === "windup" && e.brain.seconds > 0.25) e.act = "spin";
      // Right in front of him there's no way to travel: then the end of the windup is the sign.
      if (state === "windup" && !this.cuedEarly && flatDistance(e.position, this.w.heroFeet) < 4 && e.brain.seconds > MOVES.spin.windup - GARY.cue + 0.06) {
        this.cuedEarly = true;
        this.cue(e);
      }
      if (state === "attack" && this.spin) this.roll(e, dt);
      if (state === "recover" || (state === "chase" && e.orders.attack === null)) this.stop(e);
      return;
    }
    this.since += dt;
    e.orders = {};
    const due = this.receipts >= GARY.receipts || this.since > GARY.patience;
    if (!due || state !== "chase" || this.w.heroIsDown || flatDistance(e.position, this.w.heroFeet) > 14) return;
    this.asked = true;
    if (this.receipts < GARY.receipts) this.w.word(e.center.addInPlaceFromFloats(0, e.data.height / 2 + 0.2, 0), "PAYBACK TIME");
    e.orders = { attack: { ...MOVES.spin, damage: MOVES.spin.damage + this.receipts * GARY.harder } };
  }

  attackBegan(e: Enemy, a: AttackData): boolean {
    if (a.name !== "spin") return false;
    this.spin = { yaw: yawTo(e.position, this.w.heroFeet), bounces: this.isLate(e) ? 1 : 0, last: e.position.clone(), stuck: 0, cued: this.cuedEarly };
    return true;
  }

  private roll(e: Enemy, dt: number): void {
    const s = this.spin!;
    const speed = GARY.speed + this.receipts * GARY.faster;
    // A wall in the way: he slows to nothing for a moment.
    const went = flatDistance(e.position, s.last) / dt;
    s.stuck = e.brain.seconds > 0.12 && went < speed * 0.3 ? s.stuck + dt : 0;
    s.last.copyFrom(e.position);
    if (s.stuck > 0.04) {
      this.w.sound("heavyHit");
      this.w.shake(0.3);
      this.w.fx.burst(e.center, new Color3(0.75, 0.85, 1), 12, 7);
      if (s.bounces-- <= 0) return e.brain.finish();
      s.yaw = yawTo(e.position, this.w.heroFeet);
      s.stuck = -0.15;
      s.cued = false;
    }
    const arrives = (flatDistance(e.position, this.w.heroFeet) - MOVES.spin.reach - 0.4) / speed;
    if (!s.cued && arrives < GARY.cue) this.cue(e);
    const goal = yawTo(e.position, this.w.heroFeet);
    const off = angleBetween(s.yaw, goal);
    const left = Math.sin(goal - s.yaw) > 0 ? 1 : -1;
    if (off < 1.2) s.yaw += left * Math.min(off, GARY.homing * dt);
    e.orders = { attack: null, drive: heading(s.yaw).scale(speed).addInPlaceFromFloats(0, -1, 0) };
  }

  /** Now! */
  private cue(e: Enemy): void {
    if (this.spin) this.spin.cued = true;
    this.w.sound("warning");
    this.w.fx.blast(e.center, 1.5, new Color3(1, 0.15, 0.08));
  }

  private stop(e: Enemy): void {
    this.asked = this.cuedEarly = false;
    this.spin = null;
    this.since = 0;
    this.receipts = 0;
    e.act = null;
    e.orders = {};
  }

  struck(e: Enemy, a: AttackData, result: "hit" | "parried"): void {
    if (a.name !== "spin") {
      // Parrying his stamp is rude. That goes on file, too.
      if (result === "parried") this.file(e, 3);
      return;
    }
    if (result === "hit") return e.brain.finish();
    this.stop(e);
    this.open(e);
    e.act = "onBack";
    this.w.fx.burst(e.center, new Color3(0.95, 0.95, 0.9), 24, 7, 1.4);
  }

  private file(e: Enemy, n = 1): void {
    if (this.receipts >= GARY.receipts) return;
    this.receipts = Math.min(GARY.receipts, this.receipts + n);
    this.say(e, this.receipts >= GARY.receipts ? "PAYBACK TIME" : `FILED ${this.receipts}/${GARY.receipts}`);
  }

  protected refuses(e: Enemy, _hit: TrickHit): boolean {
    if (this.asked || this.time - this.lastFiled < 0.22) return this.asked;
    this.lastFiled = this.time;
    this.file(e);
    return false;
  }

  protected draw(): void {
    this.papers.show(this.receipts);
    const e = this.ones[0];
    if (!e) return this.rim.update(Vector3.Zero(), 0, 0);
    const coming = this.asked && e.act === "spin" ? (this.spin?.cued || this.cuedEarly ? 2 : this.spin ? 1 : Math.min(1, e.brain.seconds / MOVES.spin.windup)) : 0;
    this.rim.update(e.position.add(new Vector3(0, 0.95, 0)), coming, this.time);
  }
}
