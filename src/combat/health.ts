// HEALTH (issue #6) — one component shared by the hero and every enemy.
// Blade, blaster and Gravity Well all hurt things through this, and only this.

export class Health {
  private value: number;

  constructor(private limit: number) {
    this.value = limit;
  }

  get max(): number {
    return this.limit;
  }

  /** More (or less) health from now on. What you gain, you get right away. */
  setMax(max: number): void {
    this.value = Math.min(max, this.value + Math.max(0, max - this.limit));
    this.limit = max;
  }

  get current(): number {
    return this.value;
  }

  get isDead(): boolean {
    return this.value <= 0;
  }

  /** From 0 (dead) to 1 (full). */
  get fraction(): number {
    return this.value / this.max;
  }

  /**
   * Take damage.
   * @returns the damage that really landed: hitting a 5 HP enemy for 20 deals 5.
   *          0 means nothing happened (already dead, or a nonsense amount).
   */
  damage(amount: number): number {
    if (this.isDead || !(amount > 0)) return 0;
    const dealt = Math.min(amount, this.value);
    this.value -= dealt;
    return dealt;
  }

  /** The dead stay dead; use refill to bring someone back. */
  heal(amount: number): void {
    if (this.isDead || !(amount > 0)) return;
    this.value = Math.min(this.max, this.value + amount);
  }

  refill(): void {
    this.value = this.max;
  }
}
