// XP POOLS (issue #11) — Fable-style: you get better at what you use.
// Blade → Strength, blaster → Skill, powers → Will. They buy upgrades (upgrades.ts).

export type Style = "strength" | "skill" | "will";

export class XpPools {
  /** Everything ever earned. */
  readonly total: Record<Style, number> = { strength: 0, skill: 0, will: 0 };
  private spent: Record<Style, number> = { strength: 0, skill: 0, will: 0 };

  earn(style: Style, amount: number): void {
    if (amount > 0) this.total[style] += amount;
  }

  available(style: Style): number {
    return this.total[style] - this.spent[style];
  }

  /** A negative amount is a refund. */
  spend(style: Style, amount: number): void {
    this.spent[style] += amount;
  }
}
