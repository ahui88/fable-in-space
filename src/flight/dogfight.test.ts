import { describe, expect, it } from "vitest";
import { CRAFT, ENCOUNTERS, PARTS, patrolWaves, SHIP, SKY, type CraftKind, type EncounterId } from "../config/flightData";
import { StoryState } from "../story/story";
import { Dogfight, type Controls, type ShipStats } from "./dogfight";
import { add, dot, far, heading, lead, passes, sub, turnToward, unit, v } from "./vec";

const STATS: ShipStats = { hull: 100, speed: 46, damage: 9, junk: 2, luck: 0 };
const IDLE: Controls = { yaw: 0, pitch: 0, slide: 0, throttle: 0, boost: false, fire: false, roll: false, junk: false, trash: false };
function dice(seed: number): () => number {
  let s = seed * 7919 + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
/** A pilot of so-so skill: turns to the nearest enemy, a bit late and a bit off, and rolls now and then. */
function fly(waves: CraftKind[][], stats: ShipStats, seed: number, skill: number): Dogfight {
  const r = dice(seed);
  const d = new Dogfight(waves, stats, r);
  let [yaw, pitch, roll] = [0, 0, 0];
  for (let i = 0; i < 60 * 300 && d.state === "fighting"; i++) {
    const goal = [...d.foes].filter((f) => !f.sealed).sort((a, b) => far(a.at, d.ship.at) - far(b.at, d.ship.at))[0];
    if (goal) {
      const at = lead(d.ship.at, goal.at, d.moveOf(goal), 340);
      const wobble = (1 - skill) * 0.16; // people aren't machines
      const to = unit(add(unit(sub(at, d.ship.at)), v(Math.sin(d.time * 2.3 + seed) * wobble, Math.sin(d.time * 1.7) * wobble, Math.cos(d.time * 2.9) * wobble)));
      const turn = Math.atan2(to.x, to.z) - yaw;
      const speed = 1.4 + skill * 1.6;
      yaw += Math.max(-speed / 60, Math.min(speed / 60, Math.atan2(Math.sin(turn), Math.cos(turn)))) + (r() - 0.5) * 0.03 * (1.2 - skill);
      pitch += Math.max(-speed / 60, Math.min(speed / 60, -Math.asin(to.y) - pitch));
    }
    roll -= 1 / 60;
    const danger = d.foes.some((f) => f.kind === "notice" && far(f.at, d.ship.at) < 45) || d.shots.some((s) => !s.mine && far(s.at, d.ship.at) < 25);
    const rolls = danger && roll <= 0 && r() < skill;
    if (danger && roll <= 0) roll = 1.4;
    const sees = goal !== undefined && dot(heading(yaw, pitch), unit(sub(goal.at, d.ship.at))) > 0.97;
    d.tick(1 / 60, { ...IDLE, yaw, pitch, throttle: goal && far(goal.at, d.ship.at) < 80 ? -0.6 : 0.3, slide: Math.sin(d.time * 0.9), fire: sees && d.ship.heat < 0.9, roll: rolls, junk: d.locked !== null && i % 200 === 0, trash: danger && skill > 0.5 });
  }
  return d;
}

describe("sums in space", () => {
  it("turning is limited, and works for the exact opposite", () => {
    const a = turnToward(v(0, 0, 1), v(0, 0, -1), 0.1);
    expect(Math.acos(dot(a, v(0, 0, 1)))).toBeCloseTo(0.1);
    expect(turnToward(v(0, 0, 1), unit(v(0.01, 0, 1)), 0.5)).toEqual(unit(v(0.01, 0, 1)));
  });
  it("aims ahead of what moves", () => {
    const at = lead(v(0, 0, 0), v(0, 0, 100), v(20, 0, 0), 100);
    expect(far(at, v(0, 0, 0)) / 100).toBeCloseTo(at.x / 20, 1);
    expect(passes(v(0, 0, 0), v(0, 0, 10), v(1, 0, 5), 1.1)).toBe(true);
    expect(passes(v(0, 0, 0), v(0, 0, 10), v(1, 0, 15), 1.1)).toBe(false);
  });
});

describe("the ship", () => {
  it("follows your look, boosts until it's empty, and never leaves the sky", () => {
    const d = new Dogfight([], STATS, dice(1));
    (d as unknown as { untilWave: number }).untilWave = 1e9;
    d.rocks.length = 0;
    for (let i = 0; i < 60; i++) d.tick(1 / 60, { ...IDLE, yaw: 1 });
    expect(dot(d.ship.facing, heading(1, 0))).toBeGreaterThan(0.999);
    for (let i = 0; i < 60 * 40; i++) d.tick(1 / 60, { ...IDLE, yaw: 1, boost: true });
    expect(d.ship.boost).toBeLessThan(0.3);
    expect(far(d.ship.at, v(0, 0, 0))).toBeLessThan(SKY.wall + 40);
  });
  it("a roll dodges shots, a rock doesn't care", () => {
    const d = new Dogfight([], STATS, dice(1));
    (d as unknown as { untilWave: number }).untilWave = 1e9;
    d.rocks.length = 0;
    const shot = () => d.shots.push({ at: add(d.ship.at, v(0, 0, 5)), move: v(0, 0, -200), left: 1, mine: false, damage: 10 });
    d.tick(1 / 60, { ...IDLE, roll: true });
    shot();
    d.tick(1 / 60, IDLE);
    expect(d.ship.shield).toBe(SHIP.shield.most);
    d.rocks.push({ at: d.ship.at, radius: 10 });
    d.tick(1 / 60, IDLE);
    expect(d.ship.shield).toBe(SHIP.shield.most - SHIP.crash.damage);
  });
  it("the guns overheat, and recover", () => {
    const d = new Dogfight([], STATS, dice(1));
    (d as unknown as { untilWave: number }).untilWave = 1e9;
    let hotAt = 0;
    for (let i = 0; i < 60 * 6 && !hotAt; i++) {
      d.tick(1 / 60, { ...IDLE, fire: true });
      if (d.ship.isHot) hotAt = d.time;
    }
    expect(hotAt).toBeGreaterThan(1.5);
    for (let i = 0; i < 60 * 3; i++) d.tick(1 / 60, { ...IDLE, fire: true });
    expect(d.news.some((n) => n.what === "overheat")).toBe(true);
  });
});

describe("fights", () => {
  const rate = (id: EncounterId, stats: ShipStats, skill: number, n = 24) => {
    const runs = Array.from({ length: n }, (_, i) => fly(ENCOUNTERS[id].waves, stats, i + 1, skill));
    return { won: runs.filter((d) => d.state === "won").length / n, time: runs.reduce((s, d) => s + d.time, 0) / n, hull: runs.reduce((s, d) => s + d.ship.hull, 0) / n, open: runs.filter((d) => d.state === "fighting").length };
  };
  it("the first one forgives, all of them end, and better parts help", () => {
    const best: ShipStats = { hull: PARTS.hull.values[2], speed: PARTS.engine.values[2], damage: PARTS.guns.values[2], junk: 4, luck: 0 };
    const table = (["repo", "pirates", "escort", "patrol", "blockade"] as EncounterId[]).map((id) => ({ id, poor: rate(id, STATS, 0.15), good: rate(id, STATS, 0.7), upgraded: rate(id, best, 0.4) }));
    if ((globalThis as { process?: { env: Record<string, string> } }).process?.env.SHOW) for (const t of table) console.log(t.id, JSON.stringify([t.poor, t.good, t.upgraded].map((x) => [Math.round(x.won * 100), Math.round(x.time), Math.round(x.hull), x.open])));
    for (const t of table) for (const x of [t.poor, t.good, t.upgraded]) expect(x.open, t.id).toBeLessThanOrEqual(2);
    expect(table[0].poor.won).toBeGreaterThan(0.6);
    expect(table[4].upgraded.won).toBeGreaterThan(0.6);
    for (const t of table) expect(t.upgraded.won, t.id).toBeGreaterThanOrEqual(t.poor.won);
  }, 60000);
  it("the big one is sealed until its clauses are gone, and calls for help", () => {
    const d = new Dogfight([["contract"]], { ...STATS, hull: 1e6 }, dice(3));
    for (let i = 0; i < 100; i++) d.tick(1 / 60, IDLE);
    const boss = d.foes[0];
    expect([boss.sealed, d.boss?.parts]).toEqual([true, 4]);
    const hit = (d as unknown as { hit(f: unknown, n: number): void }).hit.bind(d);
    hit(boss, 100);
    expect(boss.health).toBe(CRAFT.contract.health);
    for (const f of d.foes.slice(1)) hit(f, 1000);
    expect(boss.sealed).toBe(false);
    hit(boss, 500);
    expect(d.foes.filter((f) => f.kind === "notice").length).toBe(3);
    hit(boss, 1000);
    expect(d.foes.length).toBe(0);
  });
  it("patrols grow, but not forever", () => {
    expect(patrolWaves(0)[0].length).toBe(2);
    expect(patrolWaves(99)[2].length).toBe(7);
  });
});

describe("the ship's story", () => {
  const free = () => Object.assign(new StoryState(), { stage: "done", ending: "miners", trip: "fly", credits: 1000 }) as StoryState;
  it("the first flight always has company, never two in a row", () => {
    const s = free();
    expect(new StoryState().fleet.meet(0)).toBeNull();
    expect(s.fleet.meet(0.99)).toBe("repo");
    expect(s.fleet.meet(0.99)).toBe("repo"); // turning back doesn't help
    s.fleet.payToll("repo");
    expect(s.fleet.meet(0)).toBeNull();
    s.trip = "done";
    expect(s.fleet.meet(0)).toBe("pirates");
    s.fleet.won("pirates");
    s.fleet.meet(0);
    expect(s.fleet.meet(0.9)).toBeNull();
  });
  it("parts cost credits, end at the third level, and survive a save", () => {
    const s = free();
    s.credits = 1200;
    expect([s.fleet.buy("guns"), s.fleet.buy("guns"), s.fleet.buy("guns"), s.fleet.buy("guns")]).toEqual([true, true, true, false]);
    expect([s.credits, s.fleet.price("guns"), s.fleet.stats.damage]).toEqual([0, null, 18]);
    expect(StoryState.from(JSON.parse(JSON.stringify(s))).fleet.parts.guns).toBe(3);
    for (const fleet of [null, 4, { parts: null }, { parts: { hull: 99, guns: "x" }, wins: -3 }]) expect(StoryState.from({ fleet }).fleet.stats.hull).toBeGreaterThan(0);
  });
  it("the blockade gets a little easier every time, and remembers what you shot down", () => {
    const s = free();
    s.fleet.lost("blockade", 1);
    expect([s.fleet.waves("blockade").length, s.fleet.stats.hull]).toEqual([2, 100]);
    s.fleet.lost("blockade", 1);
    expect([s.fleet.waves("blockade").length, s.fleet.stats.hull]).toEqual([1, 140]);
    for (let i = 0; i < 9; i++) s.fleet.lost("blockade", 0);
    expect([s.fleet.waves("blockade").length, s.fleet.stats.hull]).toEqual([1, 180]);
    s.fleet.won("blockade");
    expect(s.fleet.stats.hull).toBe(100);
  });
  it("friends help", () => {
    const s = free();
    for (const id of ["tilly", "lou", "vesper", "pip"] as const) s.crew.add(id);
    expect([s.fleet.stats.junk, s.fleet.stats.luck > 0, s.fleet.toll("pirates"), s.fleet.lost("repo", 0)]).toEqual([3, true, 20, 0]);
    expect(s.fleet.won("repo")).toBe(70);
  });
});
