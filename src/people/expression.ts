// ─────────────────────────────────────────────────────────────────────────────
// EXPRESSION — what every muscle of a face is doing right now.
//
// It's a stack, like layers of paint, and it never jumps:
//   1. the resting face of this person, breathing a little life by itself
//   2. a feeling: comes up muscle by muscle, peaks, relaxes, fades
//   3. small flickers: a brow on an important word, lips pressed in a pause
//   4. speech
//   5. blinks, and lids that follow the eyes
// Each muscle hangs on its own spring, with its own delay. Left and right are never in
// perfect step, because nobody's are.
//
// No Babylon in here.
// ─────────────────────────────────────────────────────────────────────────────

import { EYES, FEELINGS, MUSCLES, PART_OF, TIMING, type Feeling, type Muscle, type Part, type Pull, type Temper } from "../config/faceData";
import { between, Spring, Wander, type Chance } from "./random";

const PARTS: Part[] = ["brows", "lids", "cheeks", "mouth"];
const mirrored = (m: Muscle): Muscle => (m.endsWith("L") ? `${m.slice(0, -1)}R` : m.endsWith("R") ? `${m.slice(0, -1)}L` : m) as Muscle;
const flip = (p: Pull): Pull => Object.fromEntries(Object.entries(p).map(([m, v]) => [mirrored(m as Muscle), m === "aside" ? -v : v]));

interface Shown {
  pose: Pull;
  feeling: Feeling;
  strength: number;
  age: number;
}

export class Expression {
  /** Every muscle, 0..1 (blink goes a little below 0 for wide eyes, aside to both sides). */
  readonly now = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  private springs = Object.fromEntries(MUSCLES.map((m) => [m, new Spring()])) as Record<Muscle, Spring>;
  private lips = Object.fromEntries((["open", "oo", "ee", "press", "fv"] as const).map((m) => [m, new Spring()])) as Record<"open" | "oo" | "ee" | "press" | "fv", Spring>;
  private pace: Record<Muscle, number>;
  private delay: Record<Muscle, number>;
  private shown: Shown;
  private before: Shown;
  private lean: number; // which side of the face does more
  private life: Record<Part, Wander>;
  private uneven: Wander;
  private flickers: { pull: Pull; age: number; length: number; peak: number }[] = [];
  private untilFlicker = 2;
  private talking = new Spring();

  constructor(private readonly chance: Chance, private readonly temper: Temper = {}) {
    this.lean = chance() < 0.5 ? 1 : -1;
    this.pace = Object.fromEntries(MUSCLES.map((m) => [m, between(chance, 0.86, 1.18)])) as Record<Muscle, number>;
    this.delay = Object.fromEntries(MUSCLES.map((m) => [m, between(chance, 0, 0.055)])) as Record<Muscle, number>;
    this.life = Object.fromEntries(PARTS.map((p) => [p, new Wander(chance, p === "mouth" ? 2.7 : 2)])) as Record<Part, Wander>;
    this.uneven = new Wander(chance, 3.4);
    this.shown = this.before = this.pick("calm", 1);
    for (const m of MUSCLES) this.springs[m].value = this.temper.rest?.[m] ?? 0;
  }

  get feeling(): Feeling {
    return this.shown.feeling;
  }

  /** From here the face finds its own way to this feeling. The same one again: a fresh wave of it. */
  feel(feeling: Feeling, strength = 1): void {
    this.before = this.shown;
    this.shown = this.pick(feeling, strength);
    // Each muscle waits its own moment, so no two changes look alike.
    for (const m of MUSCLES) this.delay[m] = TIMING[PART_OF[m]].delay * between(this.chance, 0.4, 1.9) + between(this.chance, 0, 0.05);
  }

  private pick(feeling: Feeling, strength: number): Shown {
    const { poses } = FEELINGS[feeling];
    const pose = poses[Math.floor(this.chance() * poses.length)];
    // Mostly the side they favor; "forced" is even on purpose.
    const pull = this.lean * (this.chance() < 0.82 ? 1 : -1) < 0 ? flip(pose) : pose;
    const varied = feeling === "forced" ? pull : Object.fromEntries(Object.entries(pull).map(([m, v]) => [m, v * between(this.chance, 0.86, 1.12)]));
    return { feeling, strength: strength * between(this.chance, 0.92, 1.06), pose: varied, age: 0 };
  }

  /** Something small and quick on top: about a third of a second. */
  flick(pull: Pull, length = 0.45, peak = 0.35): void {
    if (this.flickers.length < 4) this.flickers.push({ pull, age: 0, length, peak });
  }

  /**
   * @param mouth what speech wants, or null when silent
   * @param lids how closed each eye is by blinking and by looking down: left, right
   */
  update(dt: number, mouth: Pull | null, lids: readonly [number, number]): void {
    const { shown, before, temper, now } = this;
    shown.age += dt;
    before.age += dt;
    const shows = temper.shows ?? 1;
    const live = Object.fromEntries(PARTS.map((p) => [p, this.life[p].step(dt)])) as Record<Part, number>;
    const uneven = this.uneven.step(dt);
    const speaks = this.talking.step(mouth ? 1 : 0, 0.25, dt);
    this.twitch(dt);

    for (const m of MUSCLES) {
      const part = PART_OF[m];
      const source = shown.age < this.delay[m] ? before : shown;
      const look = FEELINGS[source.feeling];
      const settle = Math.min(1, Math.max(0, (source.age - look.peak) / 1.6));
      const level = source.strength * shows * (1 - (1 - look.hold) * settle * settle * (3 - 2 * settle));
      const side = m.endsWith("L") ? 1 : m.endsWith("R") ? -1 : 0;
      let goal = (temper.rest?.[m] ?? 0) + (source.pose[m] ?? 0) * level;
      // Even a held face moves: a tenth stronger or weaker, and never both sides the same.
      if (source.feeling !== "forced") goal *= 1 + 0.15 * live[part] + 0.1 * uneven * side;
      if (part === "brows" && m.startsWith("browUp")) goal += Math.max(0, live.brows - 0.55) * 0.12;
      if (m === "press") goal += Math.max(0, live.mouth - 0.6) * 0.3 * (1 - speaks);
      if (m === "aside") goal += Math.max(0, Math.abs(live.mouth) - 0.7) * 0.4 * this.lean * (1 - speaks);
      for (const f of this.flickers) {
        const x = f.age / f.length;
        goal += (f.pull[m] ?? 0) * (x < f.peak ? Math.sin((x / f.peak) * (Math.PI / 2)) : Math.cos(((x - f.peak) / (1 - f.peak)) * (Math.PI / 2)));
      }
      // While talking, the words need the mouth. The corners keep the feeling.
      if (part === "mouth") goal *= m === "open" || m === "press" ? 1 - 0.85 * speaks : m.startsWith("smile") || m.startsWith("frown") ? 1 - 0.32 * speaks : 1 - 0.55 * speaks;
      const spring = this.springs[m];
      const { on, off } = TIMING[part];
      const quick = this.flickers.some((f) => f.pull[m]) ? 0.75 : 1;
      const surprise = source.feeling === "shocked" || source.feeling === "pain" ? 0.7 : 1;
      now[m] = spring.step(goal, (Math.abs(goal) > Math.abs(spring.value) ? on * surprise : off) * this.pace[m] * quick, dt);
    }
    for (const f of this.flickers) f.age += dt;
    this.flickers = this.flickers.filter((f) => f.age < f.length);

    // Lips are quick, but not instant.
    for (const m of ["open", "oo", "ee", "press", "fv"] as const) this.lips[m].step(mouth?.[m] ?? 0, m === "press" || m === "fv" ? 0.055 : 0.085, dt);
    const closed = Math.min(1, this.lips.press.value * 1.1 + this.lips.fv.value * 0.7);
    // Round lips and a broad smile fight over the same skin.
    const round = Math.max(0, this.lips.oo.value);
    now.smileL *= 1 - 0.5 * round;
    now.smileR *= 1 - 0.5 * round;
    now.open = (now.open + this.lips.open.value) * (1 - 0.92 * closed);
    now.oo += round;
    now.ee += this.lips.ee.value * (1 - 0.55 * Math.max(now.smileL, now.smileR));
    now.press = Math.min(1, now.press + this.lips.press.value);
    now.fv += this.lips.fv.value;

    // A closed eye is closed, however wide or narrow it was.
    now.blinkL = lidOver(now.blinkL, lids[0]);
    now.blinkR = lidOver(now.blinkR, lids[1]);
    for (const m of MUSCLES) now[m] = m === "aside" ? Math.min(1, Math.max(-1, now[m])) : Math.min(m === "open" ? 1.25 : 1.05, Math.max(m.startsWith("blink") ? -0.2 : 0, now[m]));
  }

  /** Little things that mean nothing: a corner of the mouth, one brow, a swallow. */
  private twitch(dt: number): void {
    this.untilFlicker -= dt;
    if (this.untilFlicker > 0 || this.shown.feeling === "forced") return;
    this.untilFlicker = between(this.chance, 1.8, 5.5);
    const side = this.chance() < 0.5 ? "L" : "R";
    const small = between(this.chance, 0.08, 0.2) * (this.temper.shows ?? 1);
    const all: Pull[] = [{ [`browUp${side}`]: small }, { [`smile${side}`]: small }, { press: small * 1.6 }, { squintL: small, squintR: small * 0.8 }, { [`frown${side}`]: small * 0.8, chin: small }, { browDownL: small, browDownR: small }];
    this.flick(all[Math.floor(this.chance() * all.length)], between(this.chance, 0.5, 1.1), 0.4);
  }
}

const lidOver = (open: number, closing: number): number => open + (1 - open) * Math.min(1, Math.max(0, closing));

/** Blinks: never on a beat, not always all the way, sometimes two. */
export class Blinks {
  private wait: number;
  private queue: { age: number; depth: number; slow: number; late: number }[] = [];

  constructor(private readonly chance: Chance, private readonly often = 1) {
    this.wait = between(chance, 0.3, 3);
  }

  get isBlinking(): boolean {
    return this.queue.length > 0;
  }

  /** Blink now, unless one is already on its way. */
  now(): void {
    if (this.queue.length > 0) return;
    const { chance } = this;
    const depth = chance() < EYES.half ? between(chance, 0.5, 0.8) : 1;
    this.queue.push({ age: 0, depth, slow: between(chance, 0.85, 1.35), late: between(chance, -0.012, 0.012) });
    if (chance() < EYES.twice) this.queue.push({ age: -between(chance, 0.24, 0.36), depth: between(chance, 0.75, 1), slow: 0.9, late: 0 });
  }

  /** @param often how the feeling changes the pace. @returns how closed: left, right */
  update(dt: number, often = 1): [number, number] {
    this.wait -= dt * often * this.often;
    if (this.wait <= 0) {
      this.now();
      // Mostly short gaps, now and then a long one.
      const { usual, least, most } = EYES.blink;
      this.wait = Math.min(most, Math.max(least, usual * Math.exp(between(this.chance, -1, 1) * 0.55 + between(this.chance, -1, 1) * 0.45)));
    }
    let [l, r] = [0, 0];
    for (const b of this.queue) {
      b.age += dt;
      l = Math.max(l, lid(b.age - b.late, b.slow) * b.depth);
      r = Math.max(r, lid(b.age + b.late, b.slow) * b.depth);
    }
    this.queue = this.queue.filter((b) => b.age < (EYES.blink.close + EYES.blink.shut + EYES.blink.open) * b.slow + 0.05);
    return [l, r];
  }
}

/** Falls fast, rises slowly. */
function lid(age: number, slow: number): number {
  const { close, shut, open } = EYES.blink;
  const t = age / slow;
  if (t <= 0) return 0;
  if (t < close) return Math.sin((t / close) * (Math.PI / 2)) ** 1.5;
  if (t < close + shut) return 1;
  const x = Math.min(1, (t - close - shut) / open);
  return 1 - x * x * (3 - 2 * x);
}
