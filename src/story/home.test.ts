import { describe, expect, it } from "vitest";
import { PracticeLog } from "../combat/practice";
import { MEAL_IDS, MEALS, POT_LINES, SLEEP } from "../config/homeData";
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
