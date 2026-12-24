// PARRY (issue #19) — timing of the parry: a short guard, then the price of missing.
//
//   press ─► guard (0.2 s) ─nothing came─► missed (0.4 s) ─► free
//              └─an attack lands─► parried: free at once
//
// No engine code. What a parry does to the attacker is up to combatWorld.ts.

import { ALMOST_ZERO, PressBuffer } from "./timers";

export interface ParryOptions {
  window: number;
  missTime: number;
}

export class Parry {
  /** Seconds since the guard went up, or null when not parrying. */
  private time: number | null = null;
  private buffer: PressBuffer;

  constructor(private readonly o: ParryOptions, bufferTime: number) {
    this.buffer = new PressBuffer(bufferTime);
  }

  /** Guarding, or recovering from a miss: nothing else can happen. */
  get isBusy(): boolean {
    return this.time !== null;
  }

  /** True while an attack would be parried. */
  get isGuarding(): boolean {
    return this.time !== null && this.time < this.o.window - ALMOST_ZERO;
  }

  /** Seconds since the guard went up. */
  get seconds(): number {
    return this.time ?? 0;
  }

  /**
   * Call once per tick.
   * @param canStart asked only when a parry is wanted. It may cancel other actions.
   * @returns true on the tick a guard goes up.
   */
  tick(dt: number, pressed: boolean, canStart: () => boolean): boolean {
    this.buffer.tick(dt, pressed);
    if (this.time !== null) {
      this.time += dt;
      if (this.time >= this.o.window + this.o.missTime - ALMOST_ZERO) this.time = null;
      return false;
    }
    if (!this.buffer.waiting || !canStart()) return false;
    this.buffer.clear();
    this.time = 0;
    return true;
  }

  /** It worked: free to strike back right away. */
  succeed(): void {
    this.time = null;
  }

  reset(): void {
    this.time = null;
    this.buffer.clear();
  }
}
