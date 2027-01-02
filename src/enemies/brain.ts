// ─────────────────────────────────────────────────────────────────────────────
// ENEMY BRAIN — what an enemy decides to do.
//
//   idle ─notices─► chase ─in range─► windup ─► attack ─► recover ─► chase
//                                        any of these ─staggered─► stagger ─► chase
//                                        half health (boss) ─► rage ─► chase, second phase
//
// One brain runs every enemy. What makes a Rusher, a drone or the boss is its data:
// a list of attacks, each with the distances it's good for. The brain picks one that
// fits, and never uses the same one three times in a row.
// No engine code: the brain gets told what it can see, and answers what it wants.
// ─────────────────────────────────────────────────────────────────────────────

import { ALMOST_ZERO } from "../combat/timers";
import type { AttackData, EnemyData } from "../config/combatData";

export type BrainState = "idle" | "chase" | "windup" | "attack" | "recover" | "stagger" | "rage";

export interface Senses {
  /** Flat distance to the hero. */
  distance: number;
  /** Nothing solid in between. */
  canSeeHero: boolean;
  /** Close enough in height for a melee attack. */
  sameLevel: boolean;
  /** Not too many others are attacking right now. */
  mayAttack: boolean;
  /** The hero is down: stop fighting. */
  heroIsDown: boolean;
  /** Somebody else decides about attacks: start this one now, or (null) none at all. */
  order?: AttackData | null;
  /** Sent somewhere: has he arrived? */
  atGoal?: boolean;
}

/** What the body should do this tick. */
export type Move = "stay" | "approach" | "backOff" | "circle" | "leap";

export class Brain {
  state: BrainState = "idle";
  /** The attack being prepared or done, or the last one. */
  attack: AttackData | null = null;
  /** True on the one tick the attack begins. */
  attackStarted = false;
  /** 2 after the boss changed tactics. */
  phase: 1 | 2 = 1;
  private time = 0;
  private cooldown = 0;
  private staggerFor = 0;
  private repeats = 0;
  /** After running into a wall: no charging for this long. He learns. Slowly. */
  private sore = 0;

  constructor(private readonly data: EnemyData, private readonly random: () => number = Math.random) {}

  /** Seconds in the current state. */
  get seconds(): number {
    return this.time;
  }

  get windupProgress(): number {
    return this.state === "windup" && this.attack ? Math.min(1, this.time / this.windupTime(this.attack)) : 0;
  }

  /** Winding up or attacking up close: counts toward the limit of simultaneous attackers. */
  get isAttackingUpClose(): boolean {
    return (this.state === "windup" || this.state === "attack") && this.attack?.boltSpeed === 0;
  }

  tick(dt: number, s: Senses): Move {
    this.attackStarted = false;
    this.time += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.sore = Math.max(0, this.sore - dt);
    if (this.data.attacks.length === 0) {
      if (this.state === "stagger" && this.done(this.staggerFor)) this.enter("idle");
      return "stay";
    }
    const a = this.attack;

    switch (this.state) {
      case "idle":
        if (!s.heroIsDown && s.distance <= this.data.noticeRange) this.enter("chase");
        return "stay";

      case "chase": {
        if (s.heroIsDown) {
          this.enter("idle");
          return "stay";
        }
        if (s.order) {
          this.attack = s.order;
          this.enter("windup");
          return "stay";
        }
        const fits = s.order === null ? [] : this.data.attacks.filter((x) => this.fits(x, s));
        const allowed = s.mayAttack ? fits : []; // the fight says whose turn it is
        if (allowed.length > 0 && this.cooldown <= ALMOST_ZERO) {
          // Usually something else than last time, sometimes the same again, never three in a row.
          const fresh = allowed.filter((x) => x !== this.attack);
          const mayRepeat = this.repeats === 0 && this.random() < 0.3;
          const choice = fresh.length > 0 && !mayRepeat ? fresh : allowed;
          const next = choice[Math.min(choice.length - 1, Math.floor(this.random() * choice.length))];
          this.repeats = next === this.attack ? this.repeats + 1 : 0;
          this.attack = next;
          this.enter("windup");
          return "stay";
        }
        if (s.atGoal !== undefined) return s.atGoal ? "stay" : "approach";
        const [near, far] = this.data.keepBetween;
        if (s.distance < near) return "backOff";
        if (fits.length === 0 || s.distance > far) return "approach";
        return "circle"; // in range, waiting for a turn
      }

      case "windup":
        if (a && this.done(this.windupTime(a))) {
          this.enter("attack");
          this.attackStarted = true;
          return a.lungeSpeed > 0 ? "leap" : "stay";
        }
        return "stay";

      case "attack":
        if (!a || this.done(a.active)) this.enter("recover");
        return a && a.lungeSpeed > 0 && this.state === "attack" ? "leap" : "stay";

      case "recover":
        if (!a || this.done(a.recovery)) {
          this.cooldown = a?.cooldown ?? 0;
          this.enter("chase");
        }
        return "stay";

      case "stagger":
        if (this.done(this.staggerFor)) this.enter("chase");
        return "stay";

      case "rage":
        if (this.done(this.data.phaseTwo?.pause ?? 0)) this.enter("chase");
        return "stay";
    }
  }

  /** Start hunting right away, wherever the hero is (enemies that arrive in a wave). */
  wake(): void {
    if (this.state === "idle") this.enter("chase");
  }

  /** Hurt: wakes up, and drops what it was doing if the hit was strong enough. */
  hurt(staggers: boolean): void {
    if (staggers && !this.data.heavyweight) this.stagger(this.data.staggerTime);
    else if (this.state === "idle" && this.data.attacks.length > 0) this.enter("chase");
  }

  /** Can't do anything for a while. A shorter one never replaces what's left of a longer one. */
  stagger(seconds: number): void {
    if (this.state === "rage") return;
    if (this.state === "stagger" && this.staggerFor - this.time > seconds) return;
    this.staggerFor = seconds;
    this.enter("stagger");
  }

  /** The attack has done what it came for. */
  finish(): void {
    if (this.state === "windup" || this.state === "attack") this.enter("recover");
  }

  /** Back on his feet before the time is up. */
  getUp(): void {
    if (this.state === "stagger") this.enter("chase");
  }

  /** Ran into something that didn't move. */
  hitWall(seconds: number): void {
    this.stagger(seconds);
    this.sore = seconds + 6;
  }

  /** Half its health is gone: time for plan B. */
  enrage(): void {
    this.phase = 2;
    this.cooldown = 0;
    this.enter("rage");
  }

  private fits(a: AttackData, s: Senses): boolean {
    if (a.phaseTwo && this.phase === 1) return false;
    if (a.wallStun && this.sore > 0) return false;
    return s.canSeeHero && s.distance >= a.from && s.distance <= a.to && (a.boltSpeed > 0 || s.sameLevel);
  }

  private windupTime(a: AttackData): number {
    return a.windup * (this.phase === 2 ? this.data.phaseTwo?.pace ?? 1 : 1);
  }

  private done(length: number): boolean {
    return this.time >= length - ALMOST_ZERO;
  }

  private enter(state: BrainState): void {
    this.state = state;
    this.time = 0;
    this.attackStarted = false; // e.g. caught by a Gravity Well in the middle of firing
  }
}
