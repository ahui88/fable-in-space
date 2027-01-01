// THE COMMITTEE — five heads, and nothing happens without a majority. Not their attacks,
// and not your hits either. So send three of them to sleep.

import type { AttackData } from "../../config/combatData";
import { COMMITTEE } from "../../config/trickData";
import { Color3, Vector3 } from "../../core/babylon";
import type { Enemy } from "../../enemies/enemy";
import { Member } from "../../fx/trickKit";
import { lineHitsCapsule } from "../targeting";
import { Trick, type TrickHit, type TrickWorld } from "./trick";

/** Where their eyes are on the model, and how big. */
const HEADS = [[-0.4, 2.74, 0.15, 0.084], [-0.16, 2.9, 0.17, 0.09], [0.02, 2.75, 0.28, 0.112], [0.21, 2.95, 0.15, 0.088], [0.43, 2.62, 0.17, 0.08]] as const;
const VIOLET = new Color3(0.7, 0.4, 1);

interface Head {
  member: Member;
  hits: number;
  /** Seconds left. 0: awake. */
  asleep: number;
  vote: "red" | "purple" | null;
  untilZ: number;
}

export class Committee extends Trick {
  private readonly heads: Head[];
  private voted = false;
  private lastBlade = -1;

  constructor(w: TrickWorld, ones: Enemy[]) {
    super("committee", w, ones);
    this.heads = HEADS.map(([, , , r]) => ({ member: new Member(this.kit, r), hits: 0, asleep: 0, vote: null, untilZ: 0 }));
  }

  private get awake(): Head[] {
    return this.heads.filter((h) => h.asleep <= 0);
  }

  protected think(dt: number): void {
    const e = this.ones[0];
    const open = this.isOpen(e);
    for (const h of this.heads) {
      if (h.asleep <= 0 || open) continue;
      h.asleep -= dt;
      if (h.asleep <= 0) h.hits = 0;
    }
    if (open) return;
    e.orders = {};
    const { state, attack } = e.brain;
    if (state === "windup" && attack) {
      if (!this.voted) this.count(attack);
    } else if (this.voted && state !== "attack") {
      this.voted = false;
      for (const h of this.heads) h.vote = null;
    }
  }

  /** All those in favor. */
  private count(a: AttackData): void {
    this.voted = true;
    const yes = a.canParry ? "red" : "purple";
    const no = a.canParry ? "purple" : "red";
    const all = this.awake.sort(() => Math.random() - 0.5);
    const against = Math.floor(Math.random() * Math.ceil(all.length / 2)); // never the majority
    all.forEach((h, i) => (h.vote = i < against ? no : yes));
  }

  private doze(e: Enemy, n = 1): void {
    const sleep = this.isLate(e) ? COMMITTEE.sleepLate : COMMITTEE.sleep;
    for (const h of this.awake.sort(() => Math.random() - 0.5).slice(0, n)) this.putToSleep(h, sleep);
    this.check(e);
  }

  private putToSleep(h: Head, seconds: number): void {
    h.asleep = seconds;
    h.vote = null;
    h.untilZ = 0;
    this.w.sound("wellAway");
  }

  private check(e: Enemy): void {
    const out = this.heads.length - this.awake.length;
    if (out >= COMMITTEE.majority) {
      for (const h of this.heads) h.vote = null;
      this.voted = false;
      this.open(e);
      e.act = "asleep";
    } else if (out > 0) this.w.word(e.center.addInPlaceFromFloats(0, e.data.height / 2 + 0.5, 0), `${out} ABSTAINED`);
  }

  protected closes(): void {
    for (const h of this.heads) {
      h.asleep = 0;
      h.hits = 0;
    }
  }

  private spotOf(e: Enemy, i: number): Vector3 {
    const [x, y, z] = HEADS[i];
    return e.spot("head", x, y, z);
  }

  private hitHead(e: Enemy, i: number, worth: number): void {
    const h = this.heads[i];
    const at = this.spotOf(e, i);
    this.w.fx.burst(at, VIOLET, 6, 5);
    this.w.sound("hit");
    e.flash();
    h.hits += worth;
    if (h.hits < COMMITTEE.shots - 1e-6) return;
    this.putToSleep(h, this.isLate(e) ? COMMITTEE.sleepLate : COMMITTEE.sleep);
    this.check(e);
  }

  boltMeets(from: Vector3, to: Vector3, worth: number, byIntern: boolean): Vector3 | null {
    const e = this.ones[0];
    if (!e || byIntern || this.isOpen(e)) return null;
    // Would it reach his body now? Then see whether it was meant for a head: those sit a little deeper in.
    const way = to.subtract(from);
    if (way.length() < 1e-4) return null;
    const near = lineHitsCapsule(from, to, e.position, e.data.height + 0.5, e.data.radius);
    if (near === null) return null;
    const dir = way.normalizeToNew();
    let best = -1;
    let least = COMMITTEE.headSize;
    this.heads.forEach((h, i) => {
      if (h.asleep > 0) return;
      const eye = this.spotOf(e, i);
      const along = Vector3.Dot(eye.subtract(from), dir);
      if (along < -0.2) return;
      const off = Vector3.Distance(eye, from.add(dir.scale(along)));
      if (off < least) [least, best] = [off, i];
    });
    if (best < 0) return null;
    this.hitHead(e, best, worth);
    return this.spotOf(e, best);
  }

  struck(e: Enemy, _a: AttackData, result: "hit" | "parried"): void {
    if (result === "parried" && !this.isOpen(e)) this.doze(e, 2);
  }

  /** A strong blow while they're bent over after a slam reaches one, too. */
  protected refuses(e: Enemy, hit: TrickHit): boolean {
    const bent = e.brain.state === "recover" && e.brain.attack?.name === "slam";
    if (hit.how !== "blade" || hit.byIntern || !hit.staggers || !bent || this.time - this.lastBlade < 0.8) return true;
    this.lastBlade = this.time;
    this.doze(e);
    return false;
  }

  get aimSpots(): Vector3[] | null {
    const e = this.ones[0];
    if (!e || this.isOpen(e)) return null;
    return this.heads.flatMap((h, i) => (h.asleep > 0 ? [] : [this.spotOf(e, i)]));
  }

  protected draw(dt: number): void {
    const e = this.ones[0];
    this.heads.forEach((h, i) => {
      if (!e) return h.member.update(Vector3.Zero(), false, null, 0);
      const at = this.spotOf(e, i);
      h.member.update(at, h.asleep > 0, h.vote, this.time + i);
      if (h.asleep <= 0) return;
      h.untilZ -= dt;
      if (h.untilZ > 0) return;
      h.untilZ = 1.1 + i * 0.13;
      this.w.word(at.addInPlaceFromFloats(0, 0.2, 0), "z");
    });
  }
}
