// UPGRADES (issue #18) — which upgrades the hero owns, and the rules for buying.

import { UPGRADES, type Upgrade, type UpgradeId } from "../config/upgradeData";
import type { Style, XpPools } from "./xp";

export type BuyState = "owned" | "affordable" | "tooExpensive" | "locked";

export class Upgrades {
  private owned = new Set<UpgradeId>();
  /** Free ones: on the test range you can try the second power without buying it. */
  readonly gifts = new Set<UpgradeId>();

  constructor(private readonly xp: XpPools) {}

  has(id: UpgradeId): boolean {
    return this.owned.has(id) || this.gifts.has(id);
  }

  /** What he paid for, and what shows on his body. A gift costs no years. */
  readonly bought = { has: (id: UpgradeId): boolean => this.owned.has(id) };

  state(u: Upgrade): BuyState {
    if (this.has(u.id)) return "owned";
    if (u.needs && !this.has(u.needs)) return "locked";
    return this.xp.available(u.style) >= u.cost ? "affordable" : "tooExpensive";
  }

  /** @returns false (and changes nothing) if it can't be bought right now. */
  buy(id: UpgradeId): boolean {
    const u = UPGRADES.find((x) => x.id === id);
    if (!u || this.state(u) !== "affordable") return false;
    this.xp.spend(u.style, u.cost);
    this.owned.add(id);
    return true;
  }

  toJSON(): UpgradeId[] {
    return [...this.owned];
  }

  /** From a save: bought again in order, so prices and requirements are always right. */
  load(saved: unknown): void {
    this.owned.clear();
    if (!Array.isArray(saved)) return;
    for (let again = true; again; ) {
      again = false;
      for (const id of saved) if (!this.has(id) && this.buy(id)) again = true;
    }
  }

  /** Give everything back, to try something else. */
  refundAll(): void {
    for (const u of UPGRADES) if (this.owned.delete(u.id)) this.xp.spend(u.style, -u.cost);
  }

  /** The cheapest upgrade this style could buy next, or null when there's nothing left. */
  nextCost(style: Style): number | null {
    const costs = UPGRADES.filter((u) => u.style === style && !this.has(u.id) && this.state(u) !== "locked").map((u) => u.cost);
    return costs.length > 0 ? Math.min(...costs) : null;
  }

  get canBuySomething(): boolean {
    return UPGRADES.some((u) => this.state(u) === "affordable");
  }
}
