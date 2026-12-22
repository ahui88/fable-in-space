// Tests for stances and attack selection (issue #3). Run `npm test`.

import { describe, expect, it } from "vitest";
import type { Action } from "../core/input";
import { CombatControls } from "./combatControls";

const TICK = 1 / 60;

function setup() {
  const combat = new CombatControls({ heavyChargeTime: 0.35 });
  const held = new Set<Action>();
  const frame = (pressed: Action[] = [], interrupted = false) =>
    combat.handleInput({ isHeld: (a) => held.has(a), wasPressed: (a) => pressed.includes(a), interrupted });
  /** One frame + one tick. `down`/`up` change which buttons are held first. */
  const step = (down: Action[] = [], up: Action[] = []) => {
    down.forEach((a) => held.add(a));
    up.forEach((a) => held.delete(a));
    frame(down);
    return combat.tick(TICK);
  };
  /** Run ticks with nothing changing; returns the attacks that came out. */
  const hold = (ticks: number) => Array.from({ length: ticks }, () => step().attack).filter((a) => a !== null);
  return { combat, held, frame, step, hold };
}

describe("CombatControls", () => {
  it("ready: a tap is a light attack, once, on release", () => {
    const { step, hold } = setup();
    expect(step(["attack"]).attack).toBeNull();
    expect(step([], ["attack"]).attack).toBe("bladeLight");
    expect(hold(60)).toEqual([]);
  });

  it("ready: holding past the charge time gives a heavy on release", () => {
    const { combat, step, hold } = setup();
    step(["attack"]);
    expect(hold(10)).toEqual([]);
    expect(combat.heavyReady).toBe(false);
    expect(hold(15)).toEqual([]);
    expect(combat.heavyReady).toBe(true);
    expect(step([], ["attack"]).attack).toBe("bladeHeavy");
  });

  it("aim: the trigger fires every tick while held, and never the blade", () => {
    const { step, hold } = setup();
    step(["aim"]);
    expect(step(["attack"]).attack).toBe("blaster");
    expect(hold(30)).toEqual(Array(30).fill("blaster"));
    expect(step([], ["attack"]).attack).toBeNull();
  });

  it("lowering the blaster stops firing at once and doesn't swing the blade", () => {
    const { step, hold } = setup();
    step(["aim"]);
    step(["attack"]);
    expect(step([], ["aim"]).attack).toBeNull();
    expect(hold(30)).toEqual([]);
    expect(step([], ["attack"]).attack).toBeNull();
  });

  it("raising the blaster cancels a blade charge", () => {
    const { step, hold } = setup();
    step(["attack"]);
    hold(30);
    step(["aim"], ["attack"]);
    expect(step([], ["aim"]).attack).toBeNull();
  });

  it("power 1 fires once per press in either stance", () => {
    const { step } = setup();
    expect(step(["power1"]).power1).toBe(true);
    expect(step().power1).toBe(false);
    step(["aim"], ["power1"]);
    expect(step(["power1"])).toEqual({ attack: null, power1: true });
  });

  it("a click that starts and ends between ticks still counts", () => {
    const { combat, frame } = setup();
    frame(["attack"]);
    frame();
    expect(combat.tick(TICK).attack).toBe("bladeLight");
  });

  it("losing focus while charging cancels the attack", () => {
    const { combat, held, frame, step, hold } = setup();
    step(["attack"]);
    hold(30);
    held.clear();
    frame([], true);
    expect(combat.tick(TICK).attack).toBeNull();
  });
});
