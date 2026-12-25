// ─────────────────────────────────────────────────────────────────────────────
// SHIFTS — the rules of the two small games: pouring drinks and digging ore.
// The screens are in ui/shiftScreens.ts. Here it's only time, presses and money.
// ─────────────────────────────────────────────────────────────────────────────

export const POURS = ["Brown", "Clear", "Fizz", "Brolly"] as const;
export const BAR = { seconds: 40, spillCost: 1.5, pay: 2, comboMost: 4, showFor: 1.5, hideAfter: 4 };

const CUSTOMERS = ["Something strong. I've met my supervisor.", "The usual. I've never been here before.", "What goes with rocks?", "Surprise me. Not like last time.", "One for me and one for my back.", "It's my birthday. It's always my birthday.", "Make it taste like a day off.", "Whatever he's not having.", "I need to forget a meeting.", "Something with a vegetable in it.", "Quick, before I remember I'm broke.", "A tall one. I'm feeling short."];

/** Drinks to pour in the right order, against the clock. Later, the recipe disappears after a moment. */
export class BarShift {
  left = BAR.seconds;
  served = 0;
  combo = 0;
  earned = 0;
  recipe: number[] = [];
  poured = 0;
  words = "";
  /** Seconds this order has been on screen. */
  age = 0;

  constructor(private readonly random: () => number = Math.random) {
    this.next();
  }

  get isOver(): boolean {
    return this.left <= 0;
  }

  /** From the fifth order on you have to remember. */
  get canSee(): boolean {
    return this.served < BAR.hideAfter || this.age < BAR.showFor;
  }

  tick(dt: number): void {
    this.left = Math.max(0, this.left - dt);
    this.age += dt;
  }

  pour(n: number): "right" | "served" | "spilled" | null {
    if (this.isOver) return null;
    if (this.recipe[this.poured] !== n) {
      this.combo = 0;
      this.left = Math.max(0, this.left - BAR.spillCost);
      this.poured = 0;
      this.age = 0; // you get to see it again
      return "spilled";
    }
    if (++this.poured < this.recipe.length) return "right";
    this.earned += BAR.pay + Math.min(BAR.comboMost, this.combo);
    this.combo++;
    this.served++;
    this.next();
    return "served";
  }

  private next(): void {
    const length = Math.min(5, 2 + Math.floor(this.served / 3));
    this.recipe = Array.from({ length }, () => Math.floor(this.random() * POURS.length));
    this.words = CUSTOMERS[Math.floor(this.random() * CUSTOMERS.length)];
    this.poured = 0;
    this.age = 0;
  }
}

export const MINE = { swings: 22, pay: 1, perfectPay: 2, comboMost: 2, speed: 0.75, speedUp: 0.07, fastest: 1.6, zone: 0.2, narrowest: 0.11, core: 0.3, wait: 2.6 };

/** A mark slides back and forth. Hit while it's on the gold. */
export class MineShift {
  swings: number = MINE.swings;
  combo = 0;
  earned = 0;
  hits = 0;
  /** 0..1 */
  at = 0;
  zone = { from: 0.4, to: 0.6 };
  private phase = 0;
  private age = 0;

  constructor(private readonly random: () => number = Math.random) {
    this.move();
  }

  get isOver(): boolean {
    return this.swings <= 0;
  }

  /** Trips across per second. */
  get speed(): number {
    return Math.min(MINE.fastest, MINE.speed + this.combo * MINE.speedUp);
  }

  tick(dt: number): "missed" | null {
    if (this.isOver) return null;
    this.phase = (this.phase + dt * this.speed) % 2;
    this.at = this.phase < 1 ? this.phase : 2 - this.phase;
    this.age += dt;
    if (this.age < MINE.wait) return null;
    this.miss(); // the seam moves on without you
    return "missed";
  }

  swing(): "perfect" | "hit" | "missed" | null {
    if (this.isOver || this.age < 0.12) return null;
    const { from, to } = this.zone;
    if (this.at < from || this.at > to) {
      this.miss();
      return "missed";
    }
    const off = Math.abs(this.at - (from + to) / 2) / (to - from);
    const perfect = off <= MINE.core / 2;
    this.earned += (perfect ? MINE.perfectPay : MINE.pay) + Math.min(MINE.comboMost, Math.floor(this.combo / 4));
    this.combo++;
    this.hits++;
    this.swings--;
    this.move();
    return perfect ? "perfect" : "hit";
  }

  private miss(): void {
    this.combo = 0;
    this.swings--;
    this.move();
  }

  private move(): void {
    const width = Math.max(MINE.narrowest, MINE.zone - this.combo * 0.008);
    const from = 0.05 + this.random() * (0.9 - width);
    this.zone = { from, to: from + width };
    this.age = 0;
  }
}
