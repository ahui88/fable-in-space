import { describe, expect, it } from "vitest";
import { PARRY } from "../config/combatData";
import { Parry } from "./parry";

const DT = 1 / 60;
const make = () => new Parry(PARRY, 0.15);
const wait = (p: Parry, seconds: number, canStart = true) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) p.tick(DT, false, () => canStart);
};

describe("Parry", () => {
  it("guards right away, for a short while, then you pay for the miss", () => {
    const p = make();
    expect(p.tick(DT, true, () => true)).toBe(true);
    expect(p.isGuarding).toBe(true);
    wait(p, 0.18);
    expect(p.isGuarding).toBe(true);
    wait(p, 0.05);
    expect([p.isGuarding, p.isBusy]).toEqual([false, true]);
    wait(p, 0.3);
    expect(p.isBusy).toBe(true);
    wait(p, 0.1);
    expect(p.isBusy).toBe(false);
  });
  it("a successful parry sets you free at once", () => {
    const p = make();
    p.tick(DT, true, () => true);
    p.succeed();
    expect(p.isBusy).toBe(false);
  });
  it("mashing doesn't keep the guard up", () => {
    const p = make();
    let guarding = 0;
    for (let i = 0; i < 180; i++) {
      p.tick(DT, i % 4 === 0, () => true);
      if (p.isGuarding) guarding++;
    }
    expect(guarding / 180).toBeLessThan(0.4);
  });
  it("pressed slightly too early, it still comes", () => {
    const p = make();
    p.tick(DT, true, () => false);
    wait(p, 0.08, false);
    expect(p.tick(DT, false, () => true)).toBe(true);
  });
});
