import { describe, expect, it } from "vitest";
import { PracticeLog } from "../combat/practice";
import { PART_IDS } from "../config/flightData";
import { MEAL_IDS, MEALS, POT_LINES, SLEEP } from "../config/homeData";
import { CURVE, onCurve } from "../world/shipPlan";
import { StoryState } from "./story";

const DAY = 120;

describe("home", () => {
  it("serves one meal at a time, until the next knockout", () => {
    const s = new StoryState();
    const served: string[] = [];
    s.onMeal = (m) => served.push(m);
    s.event("ate");
    expect([s.meal, s.extraHealth]).toEqual(["stew", 20]);
    s.event("ate chili");
    expect([s.meal, s.extraHealth]).toEqual(["chili", 0]);
    s.event("ate tea");
    s.rested = true;
    s.knockedOut();
    expect([s.meal, s.rested, served]).toEqual([null, false, ["stew", "chili", "tea"]]);
  });

  it("doesn't offer what you've just had", () => {
    const s = new StoryState();
    const offers = () => (POT_LINES.stove.choices ?? []).filter((c) => !c.if || c.if(s)).length;
    expect(offers()).toBe(MEAL_IDS.length + 1);
    s.event("ate tea");
    expect(offers()).toBe(MEAL_IDS.length);
    for (const id of MEAL_IDS) expect(MEALS[id].effect.length).toBeLessThan(40);
  });

  it("remembers dinner and a good night, also from an old save", () => {
    const s = new StoryState();
    s.event("ate chili");
    s.rested = true;
    const back = StoryState.from(JSON.parse(JSON.stringify(s)));
    expect([back?.meal, back?.rested]).toEqual(["chili", true]);
    const old = { ...JSON.parse(JSON.stringify(s)), fed: true };
    delete old.meal;
    delete old.rested;
    const was = StoryState.from(old);
    expect([was?.meal, was?.rested, was?.extraHealth]).toEqual(["stew", false, 20]);
  });

  it("sleeps to the next payday, but only when tired", () => {
    const { work } = new StoryState();
    expect(work.isTired).toBe(false);
    work.tick(DAY * SLEEP.tiredAfter + 1);
    expect(work.isTired).toBe(true);
    work.sleep();
    expect(work.isTired).toBe(false);
  });
});

describe("the training dummy", () => {
  it("adds up a combo and tells you once", () => {
    const log = new PracticeLog();
    for (let i = 0; i < 5; i++) {
      log.hit(10 + i);
      expect(log.tick(0.5)).toBeNull();
    }
    expect(log.tick(1.4)).toEqual({ hits: 5, damage: 60, best: 14, perSecond: 30 });
    expect(log.tick(9)).toBeNull();
  });

  it("ignores a single poke", () => {
    const log = new PracticeLog();
    log.hit(10);
    expect(log.tick(5)).toBeNull();
    log.hit(40);
    expect(log.tick(5)?.damage).toBe(40);
  });
});

describe("the ship gets newer", () => {
  it("looks patched up after 4 improvements, like new after 9, whichever they are", () => {
    const story = new StoryState();
    const seen: number[] = [];
    for (let n = 0; n <= 12; n++) {
      seen.push(story.fleet.condition);
      const part = PART_IDS.find((id) => story.fleet.parts[id] < 3);
      if (part) story.fleet.parts[part]++;
    }
    expect(seen).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3]);
  });
});

describe("the cockpit's curve", () => {
  it("is the same one the models follow (scripts/ship-interior/geo.py)", () => {
    expect(CURVE).toBeCloseTo(18.76, 1);
    const chair = onCurve(3.9, 2);
    expect(chair.x).toBeCloseTo(-2.62, 1);
    expect(chair.z).toBeCloseTo(11.59, 1);
    expect(onCurve(CURVE - 3.9, 2).x).toBeCloseTo(2.62, 1);
    expect(onCurve(CURVE / 2, 0).yaw).toBeCloseTo(0, 2);
  });
});
