// Tests for the enemy brain (issues #8 and #14). Run `npm test`.

import { describe, expect, it } from "vitest";
import { ENEMIES } from "../config/combatData";
import { Brain, type Senses } from "./brain";

const DT = 1 / 60;
const NEAR: Senses = { distance: 2, canSeeHero: true, sameLevel: true, mayAttack: true, heroIsDown: false };

function run(brain: Brain, seconds: number, senses: Partial<Senses> = {}) {
  const states: string[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    brain.tick(DT, { ...NEAR, ...senses });
    if (states[states.length - 1] !== brain.state) states.push(brain.state);
  }
  return states;
}

describe("Brain", () => {
  it("ignores a far hero, but wakes up when hurt", () => {
    const b = new Brain(ENEMIES.rusher);
    run(b, 1, { distance: 99 });
    expect(b.state).toBe("idle");
    b.hurt(false);
    expect(b.state).toBe("chase");
  });

  it("goes through chase, windup, attack, recover, and back", () => {
    expect(run(new Brain(ENEMIES.rusher), 1.6)).toEqual(["chase", "windup", "attack", "recover", "chase"]);
  });

  it("always gives the full warning before attacking", () => {
    const b = new Brain(ENEMIES.rusher);
    let warning = 0;
    while (!b.attackStarted) {
      b.tick(DT, NEAR);
      if (b.state === "windup") warning += DT;
    }
    expect(warning).toBeGreaterThanOrEqual(0.48);
  });

  it("chases when far, and circles while waiting for a turn", () => {
    const b = new Brain(ENEMIES.rusher);
    b.tick(DT, NEAR);
    expect(b.tick(DT, { ...NEAR, distance: 10 })).toBe("approach");
    expect(b.tick(DT, { ...NEAR, mayAttack: false })).toBe("circle");
    expect(b.tick(DT, { ...NEAR, sameLevel: false })).toBe("approach");
  });

  it("a strong hit interrupts the windup, a weak one doesn't", () => {
    const b = new Brain(ENEMIES.rusher);
    run(b, 0.2);
    expect(b.state).toBe("windup");
    b.hurt(false);
    expect(b.state).toBe("windup");
    b.hurt(true);
    expect(b.state).toBe("stagger");
  });

  it("a drone keeps its distance and needs a clear view to shoot", () => {
    const b = new Brain(ENEMIES.drone);
    b.tick(DT, { ...NEAR, distance: 20 });
    expect(b.tick(DT, { ...NEAR, distance: 20 })).toBe("approach");
    expect(b.tick(DT, { ...NEAR, distance: 4, mayAttack: false })).toBe("backOff");
    expect(b.tick(DT, { ...NEAR, distance: 10, canSeeHero: false })).toBe("approach");
    b.tick(DT, { ...NEAR, distance: 10 });
    expect(b.state).toBe("windup");
  });

  it("caught in the middle of firing, it doesn't keep firing", () => {
    const b = new Brain(ENEMIES.drone);
    while (!b.attackStarted) b.tick(DT, { ...NEAR, distance: 10 });
    b.hurt(true); // a Gravity Well grabs it; the brain isn't ticked while caught
    expect(b.attackStarted).toBe(false);
  });

  it("a woken enemy hunts from any distance", () => {
    const b = new Brain(ENEMIES.rusher);
    b.wake();
    expect(b.tick(DT, { ...NEAR, distance: 99 })).toBe("approach");
  });

  it("stops fighting when the hero is down", () => {
    const b = new Brain(ENEMIES.rusher);
    run(b, 0.1, { distance: 10 });
    run(b, 0.1, { distance: 10, heroIsDown: true });
    expect(b.state).toBe("idle");
  });

  it("the dummy never moves or attacks", () => {
    const b = new Brain(ENEMIES.dummy);
    b.hurt(false);
    expect(run(b, 2)).toEqual(["idle"]);
  });
});
