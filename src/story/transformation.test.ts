import { describe, expect, it } from "vitest";
import { UPGRADES, type UpgradeId } from "../config/upgradeData";
import { mixColor, traits, transform, yearsFor } from "./transformation";

const own = (...ids: UpgradeId[]) => ({ has: (id: UpgradeId) => ids.includes(id) });
const all = UPGRADES.map((u) => u.id);
const tree = (style: string) => UPGRADES.filter((u) => u.style === style).map((u) => u.id);

describe("transform", () => {
  it("starts young, plain and undecided", () => {
    expect(transform(own(), 0)).toEqual({ years: 22, trees: { strength: 0, skill: 0, will: 0 }, build: -0.5, old: 0, gray: 0, beard: false, tall: 1, good: 0, evil: 0 });
  });
  it("every upgrade costs years, and all of them a lifetime", () => {
    for (const u of UPGRADES) expect(transform(own(u.id), 0).years).toBe(22 + yearsFor(u.cost));
    const t = transform(own(...all), 0);
    expect(t.years).toBe(67);
    expect([t.old, t.gray, t.beard]).toEqual([1, 1, true]);
  });
  it("strength makes strong, skill makes lean and tall", () => {
    const strong = transform(own(...tree("strength")), 0);
    const quick = transform(own(...tree("skill")), 0);
    expect(strong.build).toBeGreaterThan(0.8);
    expect(quick.build).toBeLessThan(transform(own(), 0).build);
    expect(quick.tall).toBeGreaterThan(strong.tall);
  });
  it("is never good and evil at once, and small sins don't show", () => {
    for (const m of [-100, -40, -10, 0, 10, 40, 100]) {
      const t = transform(own(), m);
      expect(Math.min(t.good, t.evil)).toBe(0);
      if (Math.abs(m) <= 10) expect(t.good + t.evil).toBe(0);
    }
    expect(transform(own(), 43).good).toBeGreaterThan(0.4); // the good ending of the first quest
    expect(transform(own(), -45).evil).toBeGreaterThan(0.4);
  });
  it("people notice the obvious", () => {
    expect(traits(transform(own(), 0))).toEqual([]);
    expect(traits(transform(own(...all), -80))).toEqual(["evil", "old", "strong", "will"]);
  });
});

it("mixColor", () => {
  expect([mixColor("#000000", "#ffffff", 0), mixColor("#000000", "#ffffff", 1), mixColor("#102030", "#304050", 0.5)]).toEqual(["#000000", "#ffffff", "#203040"]);
});
