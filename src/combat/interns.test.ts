// Tests for Delegation's two helpers (issue #57). Run `npm test`.

import { describe, expect, it } from "vitest";
import { DELEGATION } from "../config/internData";
import { Vector3 } from "../core/babylon";
import { Interns, type Target } from "./interns";

const at = (x: number, z: number, y = 0) => new Vector3(x, y, z);
const robot = (x: number, z: number): Target => ({ position: at(x, z), data: { radius: 0.45 } });
const HERO = at(0, 0);
const anywhere = (goal: Vector3) => goal;

function called() {
  const interns = new Interns<Target>();
  interns.call(HERO, 0);
  const run = (seconds: number, swinging = false, reach = anywhere) => {
    let ended = false;
    for (let t = 0; t < Math.round(seconds * 60); t++) ended = interns.tick(1 / 60, HERO, 0, swinging, false, () => true, reach) || ended;
    return ended;
  };
  return { interns, run };
}

describe("interns", () => {
  it("step out to either side, and stay there", () => {
    const { interns, run } = called();
    run(1);
    const [left, right] = interns.crew;
    expect(left.feet.x).toBeCloseTo(-DELEGATION.beside, 2);
    expect(right.feet.x).toBeCloseTo(DELEGATION.beside, 2);
    expect(left.feet.z).toBeCloseTo(-DELEGATION.behind, 2);
  });

  it("each take a robot of their own, and step up to it within a windup", () => {
    const { interns, run } = called();
    run(1);
    const [mine, a, b] = [robot(0, 1.5), robot(-3, 2), robot(3.4, 1)];
    interns.assign(HERO, 0, [mine, b, a], mine);
    expect(interns.crew.map((i) => i.target)).toEqual([a, b]);
    run(0.12, true);
    for (const i of interns.crew) expect(Vector3.Distance(i.feet, i.target!.position)).toBeLessThan(0.45 + DELEGATION.standOff + 0.5);
  });

  it("help with yours when there's nobody else, from both sides", () => {
    const { interns, run } = called();
    run(1);
    const mine = robot(0, 1.6);
    interns.assign(HERO, 0, [mine], mine);
    run(0.3, true);
    const [left, right] = interns.crew;
    expect([left.target, right.target]).toEqual([mine, mine]);
    expect(right.feet.x - left.feet.x).toBeGreaterThan(1.2); // not inside each other
  });

  it("walk around a shield instead of hitting it", () => {
    const { interns, run } = called();
    run(1);
    const guard: Target = { ...robot(2.5, 2.5), facing: Math.PI, blocks: (from) => from.z < 2.5 };
    interns.assign(HERO, 0, [guard], null);
    run(0.3, true);
    expect(interns.crew[1].feet.z).toBeGreaterThan(3);
  });

  it("leave robots alone that are too far away", () => {
    const { interns } = called();
    interns.assign(HERO, 0, [robot(0, 12)], null);
    expect(interns.crew.every((i) => i.target === null)).toBe(true);
  });

  it("go home when the swing is over, and don't go through walls", () => {
    const { interns, run } = called();
    const a = robot(3, 1);
    interns.assign(HERO, 0, [a], null);
    run(0.2, true);
    run(1, false, (goal) => at(Math.min(goal.x, 1), goal.z));
    expect(interns.crew.every((i) => i.target === null)).toBe(true);
    expect(interns.crew[1].feet.x).toBeCloseTo(1, 2);
  });

  it("clock out exactly on time", () => {
    const { interns, run } = called();
    expect(run(DELEGATION.seconds - 0.1)).toBe(false);
    expect(run(0.1)).toBe(true);
    interns.dismiss();
    expect(interns.isOn).toBe(false);
  });
});
