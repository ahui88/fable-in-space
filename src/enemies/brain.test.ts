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

const boss = (dice: () => number = () => 0) => new Brain(ENEMIES.boss, dice);

describe("the boss's brain", () => {
  it("doesn't run into the same wall all day", () => {
    const b = new Brain(ENEMIES.chair, () => 0);
    b.wake();
    const far = { ...NEAR, distance: 14 };
    for (let i = 0; i < 200 && b.attack?.name !== "charge"; i++) b.tick(DT, far);
    expect(b.attack?.name).toBe("charge");
    b.hitWall(2.4);
    let charges = 0;
    let walks = 0;
    for (let i = 0; i < 60 * 8; i++) {
      if (b.tick(DT, far) === "approach") walks++;
      if (b.state === "windup") charges++;
    }
    expect([charges, walks > 100]).toEqual([0, true]);
  });
  it("picks an attack that fits the distance, and never the same one three times in a row", () => {
    const b = boss();
    const used: string[] = [];
    for (let i = 0; i < 60 * 14; i++) {
      b.tick(DT, NEAR);
      if (b.attackStarted) used.push(b.attack!.name);
    }
    expect(used.length).toBeGreaterThan(3);
    expect(new Set(used)).toEqual(new Set(["sweep", "slam"]));
    for (let i = 2; i < used.length; i++) expect(new Set(used.slice(i - 2, i + 1)).size).toBe(2);
    const far = boss();
    while (!far.attackStarted) far.tick(DT, { ...NEAR, distance: 15 });
    expect(far.attack?.name).toBe("volley");
  });
  it("keeps the charge for the second phase", () => {
    const names = (phase: 1 | 2) => {
      const seen = new Set<string>();
      let n = 0;
      const b = boss(() => (n = (n + 0.37) % 1));
      if (phase === 2) b.enrage();
      for (let i = 0; i < 60 * 40; i++) {
        b.tick(DT, { ...NEAR, distance: 10 });
        if (b.attackStarted) seen.add(b.attack!.name);
      }
      return [...seen];
    };
    expect(names(1)).not.toContain("charge");
    expect(names(2)).toContain("charge");
  });
  it("ordinary hits don't stagger it, a parry does, and nothing interrupts its rage", () => {
    const b = boss();
    run(b, 0.2);
    b.hurt(true);
    expect(b.state).toBe("windup");
    b.stagger(1.5);
    expect(b.state).toBe("stagger");
    b.enrage();
    b.stagger(1.5);
    expect(b.state).toBe("rage");
    expect(b.phase).toBe(2);
  });
  it("warns faster in the second phase", () => {
    const warning = (rage: boolean) => {
      const b = boss();
      if (rage) b.enrage();
      let t = 0;
      while (!b.attackStarted) {
        b.tick(DT, { ...NEAR, distance: 25 });
        if (b.state === "windup") t += DT;
      }
      return t;
    };
    expect(warning(true)).toBeLessThan(warning(false) - 0.1);
  });
});

it("a short stagger doesn't cut a long one short", () => {
  const b = new Brain(ENEMIES.rusher);
  b.stagger(1.5);
  run(b, 0.2);
  b.hurt(true);
  run(b, 1);
  expect(b.state).toBe("stagger");
});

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
    expect(b.tick(DT, { ...NEAR, distance: 10, canSeeHero: false })).toBe("approach");
    b.tick(DT, { ...NEAR, distance: 10 });
    expect(b.state).toBe("windup");
    run(b, 1.3, { distance: 10 }); // shot, now resting
    expect(b.tick(DT, { ...NEAR, distance: 4 })).toBe("backOff");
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

describe("under orders", () => {
  const [first] = ENEMIES.rusher.attacks;
  it("starts the ordered attack at once, from any distance, and none when told to wait", () => {
    const b = new Brain(ENEMIES.rusher, () => 0);
    b.wake();
    expect(run(b, 3, { order: null })).toEqual(["chase"]);
    b.tick(DT, { ...NEAR, distance: 25, order: { ...first, name: "special" } });
    expect([b.state, b.attack?.name]).toEqual(["windup", "special"]);
  });
  it("goes where it's sent, and stays there", () => {
    const b = new Brain(ENEMIES.rusher, () => 0);
    b.wake();
    expect(b.tick(DT, { ...NEAR, order: null, atGoal: false })).toBe("approach");
    expect(b.tick(DT, { ...NEAR, order: null, atGoal: true })).toBe("stay");
  });
  it("an attack can be over early, and a stagger too", () => {
    const b = new Brain(ENEMIES.boss, () => 0);
    b.wake();
    b.tick(DT, { ...NEAR, order: first });
    b.finish();
    expect(b.state).toBe("recover");
    b.stagger(5);
    b.getUp();
    expect(b.state).toBe("chase");
  });
});
