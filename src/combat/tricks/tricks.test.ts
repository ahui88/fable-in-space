// The numbers of the six tricks have to add up, or somebody can't be beaten. Run `npm test`.

import { describe, expect, it } from "vitest";
import { BLADE, BLASTER, PARRY } from "../../config/combatData";
import { GUNS, type Gun } from "../../config/gunData";
import { LOOKS } from "../../config/realRobotData";
import { COMMITTEE, EMPLOYEE, GARY, KEVINS, MOVES, TINY, TOAD, TRICK_OF, TRICKS, type TrickId } from "../../config/trickData";
import { BOUNTIES } from "../../config/workData";
import { modified } from "../../enemies/enemy";
import { ENEMIES } from "../../config/combatData";

const combo = BLADE.combo.reduce((n, s) => n + s.damage, 0) / BLADE.combo.reduce((n, s) => n + s.windup + s.active + s.recovery * 0.5, 0);

describe("the six tricks", () => {
  it("every look with a trick exists, and every trick has somebody", () => {
    for (const look of Object.keys(TRICK_OF)) expect(LOOKS).toHaveProperty(look);
    expect(new Set(Object.values(TRICK_OF)).size).toBe(Object.keys(TRICKS).length);
  });
  it("two to six openings are enough with the starting blade, and one never is", () => {
    for (const id of Object.keys(TRICKS) as TrickId[]) {
      const { enemy, open } = TRICKS[id];
      const each = combo * (open - 0.8); // getting there takes a moment
      const openings = enemy.health / each;
      expect(openings, id).toBeGreaterThan(1);
      expect(openings, id).toBeLessThan(6);
    }
  });
  it("whoever comes in that body fights with the trick's numbers, and keeps his size", () => {
    const gary = modified(ENEMIES.shield, BOUNTIES.gary.mod);
    expect(gary).toMatchObject({ health: TRICKS.gary.enemy.health, heavyweight: true, shield: undefined });
    expect(gary.height).toBeCloseTo(ENEMIES.shield.height * 1.45);
    expect(modified(ENEMIES.boss, BOUNTIES.committee.mod).phaseTwo).toBeUndefined();
  });
  it("nobody makes you wait longer than twelve seconds for a chance", () => {
    expect(GARY.patience + MOVES.spin.windup).toBeLessThanOrEqual(12);
    expect(TINY.ground + TINY.rise).toBeLessThanOrEqual(12);
    expect(TOAD.every + MOVES.tongue.windup).toBeLessThanOrEqual(12);
    expect(EMPLOYEE.light).toBeLessThanOrEqual(12);
    expect(KEVINS.waitAtMost + KEVINS.rest + MOVES.scuttle.windup).toBeLessThanOrEqual(12);
  });
  it("every gun can do it: Tiny's wings while he's up, three heads before the first wakes, without overheating for good", () => {
    const up = TINY.rise + TINY.hover + TINY.shadow;
    for (const gun of Object.values(GUNS) as Gun[]) {
      const worth = gun.shieldWear * (gun.spray?.drops ?? 1) * (gun.spray ? 0.6 : 1); // not every drop hits
      expect(Math.ceil(TINY.shots / worth) / gun.shotsPerSecond, gun.name).toBeLessThan(up * 0.7);
      const shots = Math.ceil(COMMITTEE.shots / worth) * COMMITTEE.majority;
      const pauses = Math.floor((shots * gun.heat) / 1) * BLASTER.heat.overheatTime;
      expect(shots / gun.shotsPerSecond + pauses, gun.name).toBeLessThan(COMMITTEE.sleepLate);
    }
  });
  it("red can be parried, purple can't, and the spin leaves time to react", () => {
    expect([MOVES.spin.canParry, MOVES.bite.canParry, MOVES.tongue.canParry, MOVES.dive.canParry, MOVES.scuttle.canParry]).toEqual([true, true, false, false, false]);
    expect(MOVES.spin.windup).toBeGreaterThan(PARRY.window * 2);
  });
});
