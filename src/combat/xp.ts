// XP POOLS (issue #11) — Fable-style: you get better at what you use.
// Blade → Strength, blaster → Skill, powers → Will. Spending comes in M2.

export type Style = "strength" | "skill" | "will";

export class XpPools {
  readonly total: Record<Style, number> = { strength: 0, skill: 0, will: 0 };

  earn(style: Style, amount: number): void {
    if (amount > 0) this.total[style] += amount;
  }
}
