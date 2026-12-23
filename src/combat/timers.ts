// Small timing helpers used by several combat systems.

/** Less time than this counts as zero (repeated subtraction leaves tiny rounding errors). */
export const ALMOST_ZERO = 1e-9;

/** Remembers a press for a short while, so pressing slightly early still works. */
export class PressBuffer {
  private left = 0;

  constructor(private readonly seconds: number) {}

  /** Call once per tick, before asking. */
  tick(dt: number, pressed: boolean): void {
    this.left = pressed ? this.seconds : Math.max(0, this.left - dt);
  }

  get waiting(): boolean {
    return this.left > ALMOST_ZERO;
  }

  clear(): void {
    this.left = 0;
  }
}

/** One timer per power, by name (issue #7). New powers need no new code here. */
export class Cooldowns {
  private left = new Map<string, number>();

  tick(dt: number): void {
    for (const [name, t] of this.left) {
      if (t - dt > ALMOST_ZERO) this.left.set(name, t - dt);
      else this.left.delete(name);
    }
  }

  isReady(name: string): boolean {
    return !this.left.has(name);
  }

  secondsLeft(name: string): number {
    return this.left.get(name) ?? 0;
  }

  /** @returns false (and changes nothing) if it isn't ready yet. */
  use(name: string, seconds: number): boolean {
    if (!this.isReady(name)) return false;
    this.left.set(name, seconds);
    return true;
  }

  clear(): void {
    this.left.clear();
  }
}
