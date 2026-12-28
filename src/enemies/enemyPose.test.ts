import { describe, expect, it } from "vitest";
import { ENEMIES } from "../config/combatData";
import { enemyPose, type EnemyMood } from "./enemyPose";

const calm: EnemyMood = { state: "chase", attack: null, seconds: 1, windup: 0, raging: false, health: 1, speed: 0 , tumbles: false};

describe("enemy poses", () => {
  it("every warning of the boss looks different", () => {
    const shapes = ENEMIES.boss.attacks.map((attack) => JSON.stringify(enemyPose("boss", { ...calm, state: "windup", windup: 1, attack }, 0)));
    expect(new Set(shapes).size).toBe(ENEMIES.boss.attacks.length);
  });
  it("a warning starts where standing still ends, so nothing pops", () => {
    for (const kind of ["rusher", "drone"] as const) {
      const a = enemyPose(kind, calm, 0);
      const b = enemyPose(kind, { ...calm, state: "windup", windup: 0, attack: ENEMIES[kind].attacks[0] }, 0);
      expect(b.lean).toBeCloseTo(a.lean);
    }
  });
  it("legs only walk when the enemy can walk", () => {
    for (const state of ["windup", "stagger", "recover"] as const) expect(enemyPose("rusher", { ...calm, state }, 0).walk).toBe(0);
    expect(enemyPose("rusher", { ...calm, speed: 5 }, 0).walk).toBe(1);
  });
});
