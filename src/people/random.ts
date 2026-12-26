// RANDOM — chance and slow wandering, for people who never do anything twice the same way.

export type Chance = () => number;

/** Always the same numbers for the same name, so Dot always favors the same side of her face. */
export function seeded(name: string): Chance {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const between = (chance: Chance, from: number, to: number): number => from + (to - from) * chance();

/** Wanders between -1 and 1 without ever repeating or jumping: a new goal about once a `pace`. */
export class Wander {
  private a: number;
  private b: number;
  private t = 0;
  private length: number;

  constructor(private readonly chance: Chance, private readonly pace: number) {
    this.a = chance() * 2 - 1;
    this.b = chance() * 2 - 1;
    this.length = pace * between(chance, 0.6, 1.4);
    this.t = chance() * this.length;
  }

  step(dt: number): number {
    this.t += dt;
    if (this.t >= this.length) {
      this.t = Math.min(this.t - this.length, this.length * 0.5);
      this.a = this.b;
      this.b = this.chance() * 2 - 1;
      this.length = this.pace * between(this.chance, 0.6, 1.4);
    }
    const x = Math.min(1, this.t / this.length);
    return this.a + (this.b - this.a) * x * x * (3 - 2 * x);
  }
}

/** Something with weight on a spring that never swings past its goal: starts gently, arrives gently. */
export class Spring {
  speed = 0;
  constructor(public value = 0) {}

  /** @param time seconds to get most of the way */
  step(goal: number, time: number, dt: number): number {
    // Solved exactly instead of in small steps, so a slow computer gives the same movement.
    const w = 4 / Math.max(0.001, time);
    const d = this.value - goal;
    const e = Math.exp(-w * dt);
    const k = (this.speed + w * d) * dt;
    this.value = goal + (d + k) * e;
    this.speed = (this.speed - w * k) * e;
    return this.value;
  }
}
