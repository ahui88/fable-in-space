// Tests for the stance rules (issue #3). Run `npm test`.

import { describe, expect, it } from "vitest";
import { CombatInput, type CombatButtons } from "./combatInput";

const NOTHING: CombatButtons = { attackPressed: false, attackHeld: false, aimHeld: false, power1Pressed: false };
const PRESS = { attackPressed: true, attackHeld: true };
const HOLD = { attackHeld: true };
const AIM = { aimHeld: true };

function make() {
  const combat = new CombatInput();
  return { tick: (b: Partial<CombatButtons> = {}) => combat.tick({ ...NOTHING, ...b }) };
}

describe("CombatInput", () => {
  it("does nothing when nothing is pressed", () => {
    expect(make().tick()).toEqual({ stance: "ready", lightAttack: false, bladeHeld: false, firing: false, power1: false, power2: false, cast: false, putAway: false });
  });

  it("swings on the very tick the button goes down, once per press", () => {
    const { tick } = make();
    expect(tick(PRESS).lightAttack).toBe(true);
    expect(tick(HOLD).lightAttack).toBe(false);
  });

  it("reports the press as held until the button is let go", () => {
    const { tick } = make();
    expect(tick(PRESS).bladeHeld).toBe(true);
    expect(tick(HOLD).bladeHeld).toBe(true);
    expect(tick().bladeHeld).toBe(false);
  });

  it("in Aim, the button fires for as long as it's held and never swings", () => {
    const { tick } = make();
    for (const b of [PRESS, HOLD, HOLD]) {
      expect(tick({ ...AIM, ...b })).toMatchObject({ stance: "aim", firing: true, lightAttack: false, bladeHeld: false });
    }
    expect(tick(AIM).firing).toBe(false);
  });

  it("a click shorter than one tick still counts", () => {
    const quick = { attackPressed: true, attackHeld: false };
    expect(make().tick(quick).lightAttack).toBe(true);
    expect(make().tick({ ...AIM, ...quick }).firing).toBe(true);
  });

  it("letting go of aim stops firing at once, and doesn't swing the blade", () => {
    const { tick } = make();
    tick({ ...AIM, ...PRESS });
    expect(tick(HOLD)).toMatchObject({ stance: "ready", firing: false, lightAttack: false, bladeHeld: false });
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
    const { tick } = make();
    tick(PRESS);
    tick({ ...AIM, ...HOLD });
    expect(tick(HOLD).bladeHeld).toBe(false);
  });

  it("the power works in both stances", () => {
    expect(make().tick({ power1Pressed: true }).power1).toBe(true);
    expect(make().tick({ ...AIM, power1Pressed: true }).power1).toBe(true);
  });

  // ── An armed power (issue #56) ──
  const PLACING = { placing: true };

  it("casts an armed power with a click that does nothing else, however long it's held", () => {
    const { tick } = make();
    expect(tick({ ...PRESS, ...PLACING })).toMatchObject({ cast: true, lightAttack: false, bladeHeld: false, firing: false });
    expect(tick(HOLD)).toMatchObject({ cast: false, lightAttack: false, bladeHeld: false });
    expect(tick({ ...HOLD, ...AIM })).toMatchObject({ firing: false });
    tick(AIM);
    expect(tick({ ...PRESS, ...AIM }).firing).toBe(true); // a new press is a shot again
  });

  it("puts an armed power away when you raise the blaster, but not when it was up already", () => {
    const { tick } = make();
    expect(tick({ ...AIM, ...PLACING })).toMatchObject({ putAway: true, cast: false, stance: "aim" });
    expect(tick({ ...AIM, ...PLACING }).putAway).toBe(false);
    expect(tick({ ...AIM, ...PRESS, ...PLACING })).toMatchObject({ cast: true, firing: false });
  });

  it("stops shooting while a power is armed", () => {
    const { tick } = make();
    expect(tick({ ...PRESS, ...AIM }).firing).toBe(true);
    expect(tick({ ...HOLD, ...AIM, ...PLACING }).firing).toBe(false);
  });
});
