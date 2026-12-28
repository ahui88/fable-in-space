// Tests for the blasters (issues #52, #53): owning them, switching, and the promise that
// a new one is different, not better.

import { describe, expect, it } from "vitest";
import { FIRST_GUN, GUN_IDS, gunOf, type Gun } from "../config/gunData";
import { StoryState } from "../story/story";
import { Arsenal } from "./arsenal";
import { BlasterHeat, heatOf } from "./blasterHeat";
import { farShare } from "./combatWorld";

const DT = 1 / 60;

/**
 * Damage a second over a minute.
 * @param isPatient stops just before it overheats and lets it cool. If not: never lets go of the trigger
 */
function play(gun: Gun, isPatient: boolean): number {
  const b = new BlasterHeat(heatOf(gun));
  let total = 0;
  let resting = false;
  for (let t = 0; t < 60; t += DT) {
    if (isPatient && b.heat + gun.heat >= 1) resting = true;
    if (b.heat === 0) resting = false;
    const before = b.heat;
    if (b.tick(DT, !resting)) total += (gun.damage + ((gun.hotDamage ?? gun.damage) - gun.damage) * before) * (gun.spray?.drops ?? 1);
  }
  return total / 60;
}

describe("the five blasters", () => {
  it("do about the same damage over a whole fight", () => {
    const all = [true, false].map((isPatient) => GUN_IDS.map((id) => +play(gunOf(id), isPatient).toFixed(1)));
    for (const d of all.flat()) {
      expect(d, JSON.stringify(all)).toBeGreaterThan(9);
      expect(d, JSON.stringify(all)).toBeLessThan(16);
    }
  });
  it("overheat if you never let go, after as many shots as the heat says", () => {
    const shots = GUN_IDS.map((id) => {
      const b = new BlasterHeat(heatOf(gunOf(id)));
      let n = 0;
      for (let t = 0; t < 20 && !b.isOverheated; t += DT) if (b.tick(DT, true)) n++;
      return n;
    });
    expect(shots).toEqual([9, 9, 6, 9, 9]); // eight cells, eight complaints: the ninth is too many
  });
  it("never shoot anything red: red bolts are the robots'", () => {
    for (const id of GUN_IDS) {
      const { color, hotColor = color } = gunOf(id).shot;
      for (const [r, g] of [color, hotColor]) expect(g / r, id).toBeGreaterThan(0.45);
    }
  });
  it("can be had: every one but the first says how", () => {
    for (const id of GUN_IDS) expect(gunOf(id).hint !== "", id).toBe(id !== FIRST_GUN);
  });
  it("soup is hot up close and cools down on the way", () => {
    const soup = gunOf("soupOfTheDay");
    expect([0, 8, 12, 16, 40].map((m) => +farShare(soup, m).toFixed(2))).toEqual([1, 1, 0.67, 0.34, 0.34]);
    expect(farShare(gunOf(FIRST_GUN), 70)).toBe(1);
  });
});

describe("Arsenal", () => {
  it("starts with one, and there's nothing to switch to", () => {
    const a = new Arsenal();
    expect([a.owned, a.held, a.turn(1)]).toEqual([[FIRST_GUN], FIRST_GUN, false]);
  });
  it("goes around in both directions", () => {
    const a = new Arsenal(["soupOfTheDay", "formalComplaint"]);
    const seen = [1, 1, 1, -1].map((s) => (a.turn(s), a.held));
    expect(seen).toEqual(["formalComplaint", "soupOfTheDay", "returnToSender", "soupOfTheDay"]);
  });
  it("puts a new one straight into his hand, once", () => {
    const a = new Arsenal();
    expect([a.add("underhand"), a.held, a.hold(FIRST_GUN), a.add("underhand"), a.held]).toEqual([true, "underhand", true, false, FIRST_GUN]);
    expect(a.hold("kindRegards")).toBe(false);
  });
  it("survives broken saves", () => {
    for (const bad of [null, 7, "x", {}, { own: 3 }, { own: ["laser", "constructor", null], held: "toString" }, { own: [], held: "underhand" }]) {
      const a = new Arsenal();
      a.load(bad);
      expect([a.owned, a.held]).toEqual([[FIRST_GUN], FIRST_GUN]);
    }
  });
});

describe("switching while hot", () => {
  it("doesn't cool it: they share a battery", () => {
    const b = new BlasterHeat(heatOf(gunOf(FIRST_GUN)));
    while (!b.isOverheated) b.tick(DT, true);
    b.use(heatOf(gunOf("kindRegards")));
    expect([b.isOverheated, b.tick(DT, true)]).toEqual([true, false]);
  });
});

describe("switching back and forth", () => {
  it("is no way around overheating", () => {
    const soup = heatOf(gunOf("soupOfTheDay"));
    const other = heatOf(gunOf(FIRST_GUN));
    const b = new BlasterHeat(soup);
    let shots = 0;
    for (let t = 0; t < 12 && !b.isOverheated; t += DT) {
      b.use(soup);
      if (b.tick(DT, true)) {
        shots++;
        b.use(other); // away at once, and back for the next shot
        for (let i = 0; i < 40; i++, t += DT) b.tick(DT, false);
      }
    }
    expect([shots, b.isOverheated]).toEqual([6, true]);
  });
});

describe("getting them", () => {
  const rich = () => {
    const s = new StoryState();
    s.stage = "done";
    s.trip = "done";
    s.credits = 5000;
    return s;
  };
  const beat = (s: StoryState, id: string) => {
    expect(s.work.take("bounty", id, 0.5)).toBe(true);
    s.work.wonBounty();
    s.collectGuns();
  };
  it("three bounties on Overtime earn Formal Complaint, and not before the third", () => {
    const s = rich();
    s.planet = "overtime";
    const news: string[] = [];
    s.onGun = (id) => news.push(id);
    beat(s, "intern");
    beat(s, "intern");
    beat(s, "gary");
    expect(news).toEqual([]);
    beat(s, "kevins");
    beat(s, "kevins");
    expect(news).toEqual(["formalComplaint"]);
  });
  it("the Former Employee of the Month leaves Kind Regards behind", () => {
    const s = rich();
    s.planet = "casino";
    beat(s, "employee");
    expect(s.guns.held).toBe("kindRegards");
  });
  it("soup is bought, Underhand is built, and nobody pays twice", () => {
    const s = rich();
    expect(s.buy("soupGun")).toBe(true);
    expect(s.guns.has("soupOfTheDay")).toBe(true);
    const before = s.credits;
    expect([s.buildGun("underhand"), s.credits, s.buildGun("underhand"), s.credits]).toEqual([true, before - 450, false, before - 450]);
    expect([s.buildGun("kindRegards"), s.gunPrice("soupOfTheDay")]).toEqual([false, null]);
    const poor = new StoryState();
    poor.credits = 449;
    expect(poor.buildGun("underhand")).toBe(false);
  });
  it("a save remembers them, and an old save starts with the first", () => {
    const s = rich();
    s.buy("soupGun");
    s.buildGun("underhand");
    s.guns.hold("soupOfTheDay");
    const back = StoryState.from(JSON.parse(JSON.stringify(s)));
    expect([back.guns.owned, back.guns.held]).toEqual([["returnToSender", "soupOfTheDay", "underhand"], "soupOfTheDay"]);
    const old = JSON.parse(JSON.stringify(s));
    delete old.guns;
    expect(StoryState.from(old).guns.owned).toEqual(["returnToSender", "soupOfTheDay"]); // the shop still knows
  });
});
