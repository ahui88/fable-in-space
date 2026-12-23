// ─────────────────────────────────────────────────────────────────────────────
// ENEMY BRAIN (issues #8 and #14) — what an enemy decides to do.
//
//   idle ─notices─► chase ─in range─► windup ─► attack ─► recover ─► chase
//                                        any of these ─staggered─► stagger ─► chase
//
// One brain runs every enemy. What makes a Rusher or a drone is its data.
// No engine code: the brain gets told what it can see, and answers what it wants.
// ─────────────────────────────────────────────────────────────────────────────

import { ALMOST_ZERO } from "../combat/timers";
import type { EnemyData } from "../config/combatData";

export type BrainState = "idle" | "chase" | "windup" | "attack" | "recover" | "stagger";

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
}

/** What the body should do this tick. */
export type Move = "stay" | "approach" | "backOff" | "circle" | "leap";

export class Brain {
  state: BrainState = "idle";
  /** True on the one tick the attack begins. */
  attackStarted = false;
  private time = 0;
  private cooldown = 0;

  constructor(private readonly data: EnemyData) {}

  /** Progress through the current state's fixed length, 0 to 1. */
  get windupProgress(): number {
    return this.state === "windup" && this.data.attack ? Math.min(1, this.time / this.data.attack.windup) : 0;
  }

  /** Winding up or attacking: counts toward the limit of simultaneous attackers. */
  get isAttacking(): boolean {
    return this.state === "windup" || this.state === "attack";
  }

  tick(dt: number, s: Senses): Move {
    const a = this.data.attack;
    this.attackStarted = false;
    this.time += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (!a) {
      if (this.state === "stagger" && this.done(this.data.staggerTime)) this.enter("idle");
      return "stay";
    }

    switch (this.state) {
      case "idle":
        if (!s.heroIsDown && s.distance <= this.data.noticeRange) this.enter("chase");
        return "stay";

      case "chase": {
        if (s.heroIsDown) {
          this.enter("idle");
          return "stay";
        }
        const inRange = s.distance <= a.maxRange && s.canSeeHero && (a.boltSpeed > 0 || s.sameLevel);
        if (inRange && s.mayAttack && this.cooldown <= ALMOST_ZERO) {
          this.enter("windup");
          return "stay";
        }
        if (s.distance < a.minRange) return "backOff";
        if (!inRange) return "approach";
        return "circle"; // in range, waiting for a turn
      }

      case "windup":
        if (this.done(a.windup)) {
          this.enter("attack");
          this.attackStarted = true;
          return a.lungeSpeed > 0 ? "leap" : "stay";
        }
        return "stay";

      case "attack":
        if (this.done(a.active)) this.enter("recover");
        return a.lungeSpeed > 0 && this.state === "attack" ? "leap" : "stay";

      case "recover":
        if (this.done(a.recovery)) {
          this.cooldown = a.cooldown;
          this.enter("chase");
        }
        return "stay";

      case "stagger":
        if (this.done(this.data.staggerTime)) this.enter("chase");
        return "stay";
    }
  }

  /** Start hunting right away, wherever the hero is (enemies that arrive in a wave). */
  wake(): void {
    if (this.state === "idle") this.enter("chase");
  }

  /** Hurt: wakes up, and drops what it was doing if the hit was strong enough. */
  hurt(staggers: boolean): void {
    if (staggers) this.enter("stagger");
    else if (this.state === "idle" && this.data.attack) this.enter("chase");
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
