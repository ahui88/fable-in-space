// ─────────────────────────────────────────────────────────────────────────────
// TRICK — what all six have in common: closed he takes nothing, something opens him
// for a few seconds, and if you don't find out what, Nan calls.
//
// The fight (combatWorld.ts) tells a trick what happens and asks it three things:
// does this hit count, what else can be hit, and who can't be seen. The trick gives
// orders to its enemies (Enemy.orders) and leaves everything else to them.
// ─────────────────────────────────────────────────────────────────────────────

import type { AttackData, SwingData } from "../../config/combatData";
import { HINT_AFTER, HINT_AGAIN, LATE, TRICKS, type TrickId } from "../../config/trickData";
import { Color3, Vector3, type Scene } from "../../core/babylon";
import type { WorldRays } from "../../core/physics";
import type { Enemy } from "../../enemies/enemy";
import type { Effects } from "../../fx/effects";
import type { SoundName } from "../../fx/sounds";
import { GOLD, OpenRing, TrickKit } from "../../fx/trickKit";

/** What a trick needs from the fight. */
export interface TrickWorld {
  readonly scene: Scene;
  readonly rays: WorldRays;
  readonly fx: Effects;
  /** Where the hero stands, and whether he stands. */
  readonly heroFeet: Vector3;
  readonly heroOnGround: boolean;
  readonly heroIsDown: boolean;
  word(at: Vector3, word: string): void;
  sound(name: SoundName): void;
  shake(amount: number): void;
  call(words: string): void;
  hurtHero(damage: number, from: Vector3, canParry: boolean): "hit" | "missed" | "parried";
  shoveHero(from: Vector3, speed: number): void;
  /** A shock wave around this enemy. */
  slam(e: Enemy, a: AttackData, radius: number): void;
  /** A bolt flies back at the hero. */
  throwBack(e: Enemy, from: Vector3, damage: number): void;
}

/** A hit, as far as a trick cares. */
export interface TrickHit {
  how: "blade" | "bolt" | "well";
  /** An intern's. Those count when he's open, but never open him. */
  byIntern: boolean;
  staggers: boolean;
  /** Bolts: most guns count as one, drops and the like as less. */
  worth: number;
  from: Vector3;
}

/** Something the blade may turn to, like an enemy. */
export interface BladeTarget {
  position: Vector3;
}

export const heading = (yaw: number) => new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
const STEEL = new Color3(0.75, 0.85, 1);
/** What Nan has already had to say, in this session: [trick] = calls. */
const told = new Map<TrickId, number>();

export abstract class Trick {
  protected readonly kit: TrickKit;
  protected time = 0;
  /** Seconds left for everybody who's open. */
  private readonly openFor = new Map<Enemy, { left: number; of: number }>();
  private readonly rings = new Map<Enemy, OpenRing>();
  private sinceOpening = 0;
  private calls = 0;
  private sinceWord = 0;
  /** How often he was opened. */
  openings = 0;

  constructor(readonly id: TrickId, protected readonly w: TrickWorld, protected ones: Enemy[]) {
    this.kit = new TrickKit(w.scene);
    for (const e of ones) this.rings.set(e, new OpenRing(this.kit));
  }

  protected get data() {
    return TRICKS[this.id];
  }
  protected isLate(e: Enemy): boolean {
    return e.health.fraction <= LATE;
  }
  has(e: Enemy): boolean {
    return this.ones.includes(e);
  }
  isOpen(e: Enemy): boolean {
    return this.openFor.has(e);
  }

  // ── What happens ──

  /** Before the enemies move. */
  tick(dt: number): void {
    this.time += dt;
    this.sinceWord += dt;
    for (const [e, o] of this.openFor) {
      o.left -= dt;
      if (o.left > 0) continue;
      this.openFor.delete(e);
      e.act = null;
      e.brain.getUp();
      this.closes(e);
    }
    if (this.ones.length === 0) return;
    this.think(dt);
    // Nan only loses patience while nothing works.
    this.sinceOpening = this.openFor.size > 0 || this.w.heroIsDown ? 0 : this.sinceOpening + dt;
    const known = told.get(this.id) ?? 0;
    const due = this.calls < known ? HINT_AGAIN * (this.calls + 1) : HINT_AFTER[this.calls];
    if (this.openings === 0 && due !== undefined && this.sinceOpening >= due) {
      // What she has said before, she says at once, and only the plain version.
      if (this.calls < known) this.calls = known - 1;
      this.w.call(this.data.hints[this.calls]);
      this.calls++;
      told.set(this.id, Math.max(known, this.calls));
    }
  }
  /** The plan, on every tick. */
  protected abstract think(dt: number): void;

  /** After the enemies have moved, before drawing. */
  render(dt: number): void {
    for (const [e, ring] of this.rings) {
      const o = this.openFor.get(e);
      ring.update(e.position, e.data.radius + 0.55, o && this.has(e) ? Math.min(1, o.left / Math.min(o.of, 30)) : null);
    }
    this.draw(dt);
  }
  protected draw(_dt: number): void {}

  /** Somebody hits him. @returns whether it hurts. */
  hit(e: Enemy, hit: TrickHit): boolean {
    if (this.isOpen(e)) return true;
    if (this.refuses(e, hit)) this.say(e);
    return false;
  }
  /** What a hit on a closed one does. @returns true: nothing else, so show the word for it. */
  protected refuses(_e: Enemy, _hit: TrickHit): boolean {
    return true;
  }
  protected say(e: Enemy, word = this.data.closed): void {
    const spot = e.center.add(heading(e.facing).scale(e.data.radius));
    this.w.fx.burst(spot, STEEL, 4, 4);
    this.w.sound("clang");
    if (this.sinceWord < 0.3) return;
    this.sinceWord = 0;
    this.w.word(e.center.addInPlaceFromFloats(0, e.data.height / 2 + 0.2, 0), word);
  }

  protected open(e: Enemy, seconds = this.data.open, word = this.data.opened): void {
    if (!this.has(e)) return;
    this.openings++;
    this.openFor.set(e, { left: seconds, of: seconds });
    e.orders = { attack: null };
    e.brain.stagger(Math.min(seconds, 60));
    const top = e.center.addInPlaceFromFloats(0, e.data.height / 2 + 0.3, 0);
    this.w.word(top, word);
    this.w.sound("shieldBreak");
    this.w.sound("perfect");
    this.w.fx.burst(e.center, GOLD, 22, 10);
    this.w.fx.blast(e.center, 1.6, GOLD);
    this.w.shake(0.45);
  }
  /** His time is up. */
  protected closes(_e: Enemy): void {}

  /** His attack begins. @returns true: the trick does it, the fight doesn't have to. */
  attackBegan(_e: Enemy, _a: AttackData): boolean {
    return false;
  }
  /** His attack reached the hero. */
  struck(_e: Enemy, _a: AttackData, _result: "hit" | "parried"): void {}
  /** Ran into a wall. */
  hitWall(_e: Enemy): void {}
  /** A Gravity Well opens. @returns true: it's gone. */
  wellOpens(_at: Vector3): boolean {
    return false;
  }
  /** Somebody is dead or gone. */
  gone(e: Enemy): void {
    this.ones = this.ones.filter((x) => x !== e);
    this.openFor.delete(e);
    this.rings.get(e)?.update(e.position, 1, null);
  }

  // ── What else there is to hit, and to see ──

  /** The hero's bolt flies from here to there. @returns where something of the trick's stops it. */
  boltMeets(_from: Vector3, _to: Vector3, _worth: number, _byIntern: boolean): Vector3 | null {
    return null;
  }
  /** The hero's blade is cutting. */
  bladeMeets(_swing: SwingData, _swingId: number, _feet: Vector3, _facing: number): void {}
  /** Where the blade may turn to, besides enemies. */
  get bladeTargets(): BladeTarget[] {
    return [];
  }
  /** Where a thumb may mean to aim. Null: at the enemies, as always. */
  get aimSpots(): Vector3[] | null {
    return null;
  }
  /** Nobody can see him, so nothing may give him away. */
  get hides(): boolean {
    return false;
  }

  dispose(): void {
    for (const e of this.ones) {
      e.orders = {};
      e.act = null;
    }
    this.kit.dispose();
  }
}
