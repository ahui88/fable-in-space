// Tests for the combat rules (issues #4, #5, #6, #7, #11, #12). Run `npm test`.
// They use the real numbers from combatData.ts where the spec depends on them.

import { describe, expect, it } from "vitest";
import { BLADE, HERO_COMBAT } from "../config/combatData";
import { GUNS } from "../config/gunData";
import { Blade, type BladeInput } from "./blade";
import { BlasterHeat, heatOf } from "./blasterHeat";
import { Dodge } from "./dodge";
import { Health } from "./health";
import { inSweep, lineHitsCapsule, pickTarget } from "./targeting";
import { Cooldowns } from "./timers";
import { XpPools } from "./xp";

const DT = 1 / 60;

describe("Health", () => {
  it("takes damage, reports what landed, and dies once", () => {
    const h = new Health(30);
    expect(h.damage(20)).toBe(20);
    expect(h.damage(20)).toBe(10); // only 10 were left
    expect(h.isDead).toBe(true);
    expect(h.damage(20)).toBe(0);
  });
  it("heals up to the maximum, but never the dead", () => {
    const h = new Health(30);
    h.damage(5);
    h.heal(100);
    expect(h.current).toBe(30);
    h.damage(30);
    h.heal(10);
    expect(h.current).toBe(0);
    h.refill();
    expect(h.fraction).toBe(1);
  });
  it("ignores nonsense amounts", () => {
    const h = new Health(30);
    for (const bad of [0, -5, NaN]) expect(h.damage(bad)).toBe(0);
    expect(h.current).toBe(30);
  });
});

describe("Blade", () => {
  const make = () => {
    const blade = new Blade({ ...BLADE, bufferTime: HERO_COMBAT.bufferTime });
    const tick = (i: Partial<BladeInput> = {}) => blade.tick(DT, { pressed: false, held: false, onGround: true, mayStart: true, ...i });
    /** Run for some seconds and list the swings that began. */
    const run = (seconds: number, i: (n: number) => Partial<BladeInput> = () => ({})) => {
      const names: string[] = [];
      for (let n = 0; n < Math.round(seconds / DT); n++) {
        tick(i(n));
        if (blade.started) names.push(blade.swing.name);
      }
      return names;
    };
    return { blade, tick, run };
  };
  const PRESS = { pressed: true, held: true };

  it("one tap: windup, active, recovery, idle, with the spec's timing", () => {
    const { blade, tick } = make();
    tick(PRESS);
    const count = { windup: 0, active: 0, recovery: 0, idle: 0 };
    for (let i = 0; i < 60; i++) {
      count[blade.phase]++;
      tick();
    }
    expect(count.windup * DT).toBeCloseTo(0.1, 1);
    expect(count.active * DT).toBeCloseTo(0.08, 1);
    expect(count.recovery * DT).toBeCloseTo(0.22, 1);
    expect(blade.phase).toBe("idle");
  });

  it("mashing gives light 1, light 2, finisher, and starts over; no faster than the spec", () => {
    const { run } = make();
    const swings = run(3, (n) => ({ pressed: n % 5 === 0, held: false }));
    expect(swings.slice(0, 4)).toEqual(["light 1", "light 2", "finisher", "light 1"]);
    expect(swings.length).toBeLessThanOrEqual(7); // a full combo takes ~1.5 s
  });

  it("holding flows from light 1 into exactly one heavy", () => {
    const { run } = make();
    expect(run(2, (n) => ({ pressed: n === 0, held: true }))).toEqual(["light 1", "heavy"]);
  });

  it("letting go during the charge cancels the heavy", () => {
    const { blade, run } = make();
    run(0.3, (n) => ({ pressed: n === 0, held: true }));
    expect(blade.isHeavy).toBe(true);
    run(0.05);
    expect(blade.phase).toBe("recovery");
    expect(blade.isHeavy).toBe(false);
  });

  it("a dodge cancels the heavy's charge", () => {
    const { blade, run } = make();
    run(0.3, (n) => ({ pressed: n === 0, held: true }));
    expect(blade.isHeavy).toBe(true);
    expect(blade.cancelForDodge()).toBe(true);
    expect(blade.phase).toBe("idle");
  });

  it("no heavy after the finisher", () => {
    const { run } = make();
    run(0.8, (n) => ({ pressed: n === 0 || n === 20, held: false })); // light 1, light 2
    const rest = run(2, (n) => ({ pressed: n === 0, held: true }));
    expect(rest).toEqual(["finisher"]);
  });

  it("the combo starts over after a pause", () => {
    const { run } = make();
    run(1.2, (n) => ({ pressed: n === 0 }));
    expect(run(0.1, (n) => ({ pressed: n === 0 }))).toEqual(["light 1"]);
  });

  it("in the air: one light slash per jump, no combo and no heavy", () => {
    const { run } = make();
    expect(run(2, (n) => ({ pressed: n % 5 === 0, held: true, onGround: false }))).toEqual(["light 1"]);
    run(0.6);
    expect(run(0.1, (n) => ({ pressed: n === 0, onGround: false }))).toEqual(["light 1"]);
  });

  it("upgrade: the full combo in the air, once per jump, and never a heavy", () => {
    const { run } = make();
    const air = { onGround: false, airCombo: true };
    expect(run(3, (n) => ({ ...air, pressed: n % 5 === 0, held: true }))).toEqual(["light 1", "light 2", "finisher"]);
    run(1.5, () => ({ airCombo: true })); // land, and let any leftover press play out
    expect(run(0.1, (n) => ({ ...air, pressed: n === 0 }))).toEqual(["light 1"]);
  });

  it("upgrade: pausing between air swings doesn't give more than three", () => {
    const { run } = make();
    expect(run(8, (n) => ({ onGround: false, airCombo: true, pressed: n % 60 === 0 })).length).toBe(3);
  });

  it("a press while something else has priority waits briefly, then is forgotten", () => {
    const { run } = make();
    expect(run(0.1, (n) => ({ pressed: n === 0, mayStart: false }))).toEqual([]);
    expect(run(0.02)).toEqual(["light 1"]);
    const late = make();
    late.run(0.3, (n) => ({ pressed: n === 0, mayStart: false }));
    expect(late.run(0.1)).toEqual([]);
  });

  it("dodging cancels the recovery but not the windup; being hurt cancels the windup", () => {
    const { blade, tick, run } = make();
    tick(PRESS);
    expect(blade.cancelForDodge()).toBe(false);
    blade.interrupt();
    expect(blade.phase).toBe("idle");
    run(0.7);
    tick(PRESS);
    run(0.25);
    expect(blade.phase).toBe("recovery");
    expect(blade.cancelForDodge()).toBe(true);
    expect(blade.phase).toBe("idle");
  });
});

describe("Dodge", () => {
  const make = () => new Dodge(HERO_COMBAT.dodge, HERO_COMBAT.dodgeBufferTime);
  const yes = () => true;

  it("starts on the press, and covers 4 m", () => {
    const d = make();
    expect(d.tick(DT, true, yes)).toBe(true);
    let meters = 0;
    while (d.isRolling) {
      meters += d.speed * DT;
      d.tick(DT, false, yes);
    }
    expect(meters).toBeCloseTo(4, 0);
  });

  it("is safe from 0.05 s to 0.30 s only", () => {
    const d = make();
    d.tick(DT, true, yes);
    const safe: number[] = [];
    for (let n = 0; d.isRolling; n++) {
      if (d.isSafe) safe.push(n * DT);
      d.tick(DT, false, yes);
    }
    expect(safe[0]).toBeCloseTo(0.05, 2);
    expect(safe[safe.length - 1]).toBeLessThan(0.3);
    expect(safe.length * DT).toBeCloseTo(0.25, 1);
  });

  it("can't be repeated faster than the cooldown, however much you mash", () => {
    const d = make();
    let rolls = 0;
    for (let i = 0; i < 180; i++) if (d.tick(DT, i % 3 === 0, yes)) rolls++;
    expect(rolls).toBe(4); // one every 0.85 s
  });

  it("waits for permission, e.g. until a windup ends", () => {
    const d = make();
    expect(d.tick(DT, true, () => false)).toBe(false);
    expect(d.tick(DT, false, yes)).toBe(true);
  });
});

describe("BlasterHeat", () => {
  const run = (b: BlasterHeat, seconds: number, trigger: boolean) => {
    let shots = 0;
    for (let i = 0; i < Math.round(seconds / DT); i++) if (b.tick(DT, trigger)) shots++;
    return shots;
  };

  it("overheats on the 9th shot, and locks for 1.5 s", () => {
    const b = new BlasterHeat(heatOf(GUNS.returnToSender));
    expect(run(b, 1.45, true)).toBe(9);
    expect(b.isOverheated).toBe(true);
    expect(run(b, 1.3, true)).toBe(0);
    expect(run(b, 0.2, true)).toBeGreaterThan(0);
  });

  it("after overheating, heat ticks down to 60% instead of resetting", () => {
    const b = new BlasterHeat(heatOf(GUNS.returnToSender));
    while (!b.isOverheated) b.tick(DT, true);
    let last = 1;
    while (b.isOverheated) {
      b.tick(DT, false);
      expect(b.heat).toBeLessThan(last);
      last = b.heat;
    }
    expect(b.heat).toBeCloseTo(0.6, 1);
  });

  it("keep firing and it overheats again after only 4 shots; wait and it cools fully", () => {
    const b = new BlasterHeat(heatOf(GUNS.returnToSender));
    while (!b.isOverheated) b.tick(DT, true);
    while (b.isOverheated) b.tick(DT, false);
    const patient = new BlasterHeat(heatOf(GUNS.returnToSender));
    Object.assign(patient, b);
    let shots = 0;
    while (!b.isOverheated) if (b.tick(DT, true)) shots++;
    expect(shots).toBe(4);
    run(patient, 1.5, false);
    expect(patient.heat).toBe(0);
  });

  it("cools down when you stop in time", () => {
    const b = new BlasterHeat(heatOf(GUNS.returnToSender));
    run(b, 1.2, true);
    expect(b.isOverheated).toBe(false);
    run(b, 2, false);
    expect(b.heat).toBe(0);
  });

  it("stopping in time beats overheating", () => {
    const greedy = run(new BlasterHeat(heatOf(GUNS.returnToSender)), 60, true);
    const smart = new BlasterHeat(heatOf(GUNS.returnToSender));
    let shots = 0;
    let resting = false;
    for (let i = 0; i < 3600; i++) {
      if (smart.heat > 0.88) resting = true;
      if (smart.heat === 0) resting = false;
      if (smart.tick(DT, !resting)) shots++;
    }
    expect(shots).toBeGreaterThan(greedy);
  });

  it("clicking fast can't beat the fire rate", () => {
    const b = new BlasterHeat(heatOf(GUNS.returnToSender));
    let shots = 0;
    for (let i = 0; i < 60; i++) if (b.tick(DT, i % 2 === 0)) shots++;
    expect(shots).toBeLessThanOrEqual(6);
  });
});

describe("Cooldowns and XP", () => {
  it("each power has its own timer", () => {
    const c = new Cooldowns();
    expect(c.use("well", 1)).toBe(true);
    expect(c.use("well", 1)).toBe(false);
    expect(c.use("other", 1)).toBe(true);
    for (let i = 0; i < 60; i++) c.tick(DT);
    expect(c.isReady("well")).toBe(true);
  });
  it("each style fills only its own pool", () => {
    const xp = new XpPools();
    xp.earn("skill", 5);
    xp.earn("will", -3);
    expect(xp.total).toEqual({ strength: 0, skill: 5, will: 0 });
  });
});

describe("Targeting", () => {
  const O = { x: 0, y: 0, z: 0 };
  const at = (x: number, z: number) => ({ position: { x, y: 0, z } });

  it("the assist never picks something behind you or too far away", () => {
    expect(pickTarget(O, 0, [at(0, -2), at(0, 7), at(3, 0)], BLADE.assist)).toBeNull();
  });
  it("the assist prefers what's close and centered", () => {
    const near = at(0.5, 2);
    expect(pickTarget(O, 0, [at(0, 5.5), near, at(2, 2.2)], BLADE.assist)).toBe(near);
  });
  it("works across the south direction, where the angle wraps around", () => {
    const t = at(0.3, -3);
    expect(pickTarget(O, -Math.PI + 0.05, [t], BLADE.assist)).toBe(t);
  });
  it("a sweep hits in front, within reach, and not behind", () => {
    expect(inSweep(O, 0, 2.2, 100, { x: 0, y: 0, z: 2.5 }, 0.45)).toBe(true);
    expect(inSweep(O, 0, 2.2, 100, { x: 0, y: 0, z: 3 }, 0.45)).toBe(false);
    expect(inSweep(O, 0, 2.2, 100, { x: 0, y: 0, z: -1.5 }, 0.45)).toBe(false);
  });
  it("a bolt hits a fighter in its path, even a fast one, and misses beside it", () => {
    const feet = { x: 0, y: 0, z: 5 };
    expect(lineHitsCapsule({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 60 }, feet, 1.5, 0.45)).toBeCloseTo(4.6 / 60, 2);
    expect(lineHitsCapsule({ x: 1, y: 1, z: 0 }, { x: 1, y: 1, z: 60 }, feet, 1.5, 0.45)).toBeNull();
    expect(lineHitsCapsule({ x: 0, y: 2, z: 0 }, { x: 0, y: 2, z: 60 }, feet, 1.5, 0.45)).toBeNull();
  });
});
