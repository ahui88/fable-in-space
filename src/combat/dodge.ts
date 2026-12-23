// DODGE (issue #12) — timing of the dodge roll: movement, safe moments, cooldown.

import { ALMOST_ZERO, PressBuffer } from "./timers";

export interface DodgeOptions {
  distance: number;
  duration: number;
  /** Attacks pass through you between these two moments of the roll. */
  safeFrom: number;
  safeUntil: number;
  /** Seconds after a roll ends before the next one. */
  cooldown: number;
}

export class Dodge {
  /** Seconds into the roll, or null when not rolling. */
  private time: number | null = null;
  private cooldownLeft = 0;
  private buffer: PressBuffer;

  constructor(private readonly o: DodgeOptions, bufferTime: number) {
    this.buffer = new PressBuffer(bufferTime);
  }

  get isRolling(): boolean {
    return this.time !== null;
  }

  /** True while attacks pass through you. */
  get isSafe(): boolean {
    return this.time !== null && this.time >= this.o.safeFrom - ALMOST_ZERO && this.time < this.o.safeUntil - ALMOST_ZERO;
  }

  get progress(): number {
    return this.time === null ? 0 : Math.min(1, this.time / this.o.duration);
  }

  get speed(): number {
    return this.o.distance / this.o.duration;
  }

  /**
   * Call once per tick.
   * @param canStart asked only when a roll is wanted and off cooldown. It may cancel
   *                 other actions, and answers whether the roll can happen now.
   * @returns true on the tick a roll begins.
   */
  tick(dt: number, pressed: boolean, canStart: () => boolean): boolean {
    this.buffer.tick(dt, pressed);
    if (this.time !== null) {
      this.time += dt;
      if (this.time >= this.o.duration - ALMOST_ZERO) {
        this.time = null;
        this.cooldownLeft = this.o.cooldown;
      }
      return false;
    }
    this.cooldownLeft = Math.max(0, this.cooldownLeft - dt);
    if (this.cooldownLeft > ALMOST_ZERO || !this.buffer.waiting || !canStart()) return false;
    this.buffer.clear();
    this.time = 0;
    return true;
  }

  reset(): void {
    this.time = null;
    this.cooldownLeft = 0;
    this.buffer.clear();
  }
}
