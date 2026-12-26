// PRACTICE — adds up what you do to the training dummy, so you can compare weapons and skills.

import { PRACTICE } from "../config/homeData";

export interface PracticeResult {
  hits: number;
  damage: number;
  best: number;
  /** Damage per second, from the first hit to the last. Null when it was all over at once. */
  perSecond: number | null;
}

export class PracticeLog {
  private hits = 0;
  private damage = 0;
  private best = 0;
  private lasted = 0;
  private quiet = 0;

  hit(damage: number): void {
    if (this.hits > 0) this.lasted += this.quiet;
    this.quiet = 0;
    this.hits++;
    this.damage += damage;
    this.best = Math.max(this.best, damage);
  }

  /** @returns the result, once, when you've stopped for a moment */
  tick(dt: number): PracticeResult | null {
    if (this.hits === 0) return null;
    this.quiet += dt;
    if (this.quiet < PRACTICE.pause) return null;
    const { hits, damage, best, lasted } = this;
    this.reset();
    return hits < PRACTICE.minHits && best < PRACTICE.bigHit ? null : { hits, damage: Math.round(damage), best: Math.round(best), perSecond: lasted > 0.4 ? Math.round(damage / lasted) : null };
  }

  reset(): void {
    this.hits = this.damage = this.best = this.lasted = this.quiet = 0;
  }
}
