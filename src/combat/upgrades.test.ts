// Tests for buying upgrades (issue #18). Run `npm test`.

import { describe, expect, it } from "vitest";
import { UPGRADES } from "../config/upgradeData";
import { Upgrades } from "./upgrades";
import { XpPools } from "./xp";

const make = (xp: Partial<Record<"strength" | "skill" | "will", number>> = {}) => {
  const pools = new XpPools();
  for (const [style, n] of Object.entries(xp)) pools.earn(style as "skill", n);
  return { pools, upgrades: new Upgrades(pools) };
};

describe("Upgrades", () => {
  it("buys with the right pool, once", () => {
    const { pools, upgrades } = make({ strength: 100, skill: 100 });
    expect(upgrades.buy("longBlade")).toBe(true);
    expect(upgrades.has("longBlade")).toBe(true);
    expect(pools.available("strength")).toBe(40);
    expect(pools.available("skill")).toBe(100);
    expect(upgrades.buy("longBlade")).toBe(false);
    expect(pools.available("strength")).toBe(40);
  });
  it("needs enough XP, and the earlier upgrade", () => {
    expect(make({ strength: 59 }).upgrades.buy("longBlade")).toBe(false);
    expect(make({ strength: 999 }).upgrades.buy("airCombo")).toBe(false);
  });
  it("refunds everything, and keeps the XP total", () => {
    const { pools, upgrades } = make({ will: 200 });
    upgrades.buy("bigWell");
    upgrades.buy("quickWell");
    upgrades.refundAll();
    expect(pools.available("will")).toBe(200);
    expect(upgrades.has("bigWell")).toBe(false);
  });
  it("names the price of the next upgrade", () => {
    const { upgrades } = make({ skill: 9999 });
    expect(upgrades.nextCost("skill")).toBe(60);
    for (const u of UPGRADES) if (u.style === "skill") upgrades.buy(u.id);
    expect(upgrades.nextCost("skill")).toBeNull();
  });
  it("the data makes sense: at least 4 per tree, all reachable within their own tree, unique ids", () => {
    const { upgrades } = make({ strength: 9999, skill: 9999, will: 9999 });
    expect(new Set(UPGRADES.map((u) => u.id)).size).toBe(UPGRADES.length);
    for (const style of ["strength", "skill", "will"]) expect(UPGRADES.filter((u) => u.style === style).length).toBeGreaterThanOrEqual(4);
    for (const u of UPGRADES) {
      if (u.needs) expect(UPGRADES.find((x) => x.id === u.needs)?.style).toBe(u.style);
      expect(upgrades.buy(u.id)).toBe(true);
    }
  });
});
