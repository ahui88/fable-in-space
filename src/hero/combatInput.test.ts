// Tests for the stance rules (issue #3). Run `npm test`.

import { describe, expect, it } from "vitest";
import { CombatInput, type CombatButtons } from "./combatInput";

const TICK = 1 / 60;
const NOTHING: CombatButtons = { attackPressed: false, attackHeld: false, aimHeld: false, power1Pressed: false };
const PRESS = { attackPressed: true, attackHeld: true };
const HOLD = { attackHeld: true };
const AIM = { aimHeld: true };

function make(heavyHoldTime = 0.18) {
  const combat = new CombatInput({ heavyHoldTime });
  const tick = (b: Partial<CombatButtons> = {}) => combat.tick(TICK, { ...NOTHING, ...b });
  return { tick };
}

describe("CombatInput", () => {
  it("does nothing when nothing is pressed", () => {
    expect(make().tick()).toEqual({
      stance: "ready", lightAttack: false, heavyAttack: false, firing: false, power1: false,
    });
  });

  it("swings on the very tick the button goes down, once per press", () => {
    const { tick } = make();
    expect(tick(PRESS).lightAttack).toBe(true);
    expect(tick(HOLD).lightAttack).toBe(false);
  });

  it("asks for exactly one heavy while the button stays down, after the hold time", () => {
    const { tick } = make(0.1); // 0.1 s = 6 ticks after the press
    tick(PRESS);
    const heavies = Array.from({ length: 30 }, () => tick(HOLD).heavyAttack);
    expect(heavies.indexOf(true)).toBe(5);
    expect(heavies.filter(Boolean).length).toBe(1);
  });

  it("a tap never becomes a heavy, even when tapped again and again", () => {
    const { tick } = make(0.1);
    for (let i = 0; i < 10; i++) {
      expect(tick(PRESS).heavyAttack).toBe(false);
      for (let j = 0; j < 3; j++) expect(tick(HOLD).heavyAttack).toBe(false);
      expect(tick().heavyAttack).toBe(false);
    }
  });

  it("in Aim, the button fires for as long as it's held and never swings", () => {
    const { tick } = make();
    for (const b of [PRESS, HOLD, HOLD]) {
      expect(tick({ ...AIM, ...b })).toMatchObject({ stance: "aim", firing: true, lightAttack: false });
    }
    expect(tick(AIM).firing).toBe(false);
  });

  it("a click shorter than one tick still counts", () => {
    const quick = { attackPressed: true, attackHeld: false };
    expect(make().tick(quick).lightAttack).toBe(true);
    expect(make().tick({ ...AIM, ...quick }).firing).toBe(true);
  });

  it("letting go of aim stops firing at once, and doesn't swing the blade", () => {
    const { tick } = make(0.1);
    tick({ ...AIM, ...PRESS });
    for (let i = 0; i < 30; i++) {
      expect(tick(HOLD)).toMatchObject({ stance: "ready", firing: false, lightAttack: false, heavyAttack: false });
    }
  });

  it("clicking and letting go of aim in the same tick is a shot, not a swing", () => {
    const { tick } = make();
    tick(AIM);
    expect(tick(PRESS)).toMatchObject({ stance: "aim", firing: true, lightAttack: false });
    expect(tick(HOLD)).toMatchObject({ stance: "ready", firing: false, lightAttack: false });
    tick();
    expect(tick(PRESS).lightAttack).toBe(true); // the next click swings as normal
  });

  it("raising the blaster mid-hold drops the heavy", () => {
    const { tick } = make(0.1);
    tick(PRESS);
    tick({ ...AIM, ...HOLD });
    for (let i = 0; i < 30; i++) expect(tick(HOLD).heavyAttack).toBe(false);
  });

  it("the power works in both stances", () => {
    expect(make().tick({ power1Pressed: true }).power1).toBe(true);
    expect(make().tick({ ...AIM, power1Pressed: true }).power1).toBe(true);
  });
});
