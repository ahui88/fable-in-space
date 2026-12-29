import { describe, expect, it } from "vitest";
import { CRATES, fightTime, NERVES } from "../config/townReactionData";
import { isIndoors, OPEN_HOUSES, toHouse } from "../config/townData";
import { behind, Hideouts, Nerves, passes, type Sight, type Spot2, type Wish } from "./nerves";

const DT = 1 / 30;
const calm = (at: Spot2): Sight => ({ at: { ...at }, hero: { x: 0, z: 40 }, foes: [], danger: false, isYard: false, standing: "nobody", scored: false, arrived: false });
/** Walks straight wherever they want to go. */
class Person {
  readonly nerves: Nerves;
  wish: Wish = { path: null, runs: false, move: "Walk", look: null };
  private path: Spot2[] | null = null;
  private step = 0;
  constructor(hideouts: Hideouts, readonly s: Sight) {
    this.nerves = new Nerves(hideouts, () => 0.5);
  }
  run(seconds: number, each: () => void = () => {}): this {
    for (let t = 0; t < seconds; t += DT) {
      this.s.arrived = this.path !== null && this.step >= this.path.length;
      this.wish = this.nerves.update(DT, this.s, () => ({ x: 1.35, z: -12 }));
      if (this.wish.path !== this.path) [this.path, this.step] = [this.wish.path, 0];
      const goal = this.path?.[this.step];
      if (goal) {
        const { at } = this.s as { at: Spot2 };
        const d = Math.hypot(goal.x - at.x, goal.z - at.z);
        const go = Math.min(d, (this.wish.runs ? 5 : 1.4) * DT);
        if (d > 1e-6) [at.x, at.z] = [at.x + ((goal.x - at.x) / d) * go, at.z + ((goal.z - at.z) / d) * go];
        if (d - go < 0.05) this.step++;
      }
      each();
    }
    return this;
  }
}
const fight = (p: Person, foe: Spot2) => Object.assign(p.s, { danger: true, foes: [foe], hero: { x: foe.x, z: foe.z - 2 } });
const peace = (p: Person) => Object.assign(p.s, { danger: false, foes: [] });

describe("nerves", () => {
  it("nothing going on: they just walk", () => {
    const p = new Person(new Hideouts(), calm({ x: 1, z: -12 })).run(5);
    expect(p.nerves.isCalm && p.wish.move).toBe("Walk");
  });

  it("a nobody's fight: flinch, run, hide, look around, go on", () => {
    const p = new Person(new Hideouts(), calm({ x: 1, z: -12 }));
    fight(p, { x: 0, z: -6 });
    const seen: string[] = [];
    const note = () => void (seen.at(-1) !== p.nerves.state && seen.push(p.nerves.state));
    p.run(10, note);
    expect(p.nerves.state).toBe("hide");
    peace(p);
    p.run(25, note);
    expect(seen).toEqual(["flinch", "flee", "hide", "look", "back", "calm"]);
  });

  it("far away, a fight is somebody else's problem", () => {
    const p = new Person(new Hideouts(), calm({ x: 1, z: -20 }));
    fight(p, { x: 0, z: 14 });
    expect(p.run(3).nerves.isCalm).toBe(true);
  });

  it("behind the crates means: the crates are in between", () => {
    for (const [x, z] of CRATES) for (const side of [-1, 1]) for (const a of [0, 1, 2, 3, 4, 5]) {
      const danger = { x: x + Math.sin(a) * 6, z: z + Math.cos(a) * 6 };
      const at = behind({ x, z }, side, danger);
      expect(passes(at, danger, { x, z })).toBeLessThan(0.6);
      expect(Math.hypot(at.x - x, at.z - z)).toBeGreaterThan(1.3);
    }
  });

  it("no two in the same place, and enough places for everybody", () => {
    const h = new Hideouts();
    const people = [0, 1, 2, 3, 4].map((i) => new Person(h, calm({ x: i - 2, z: -8 - i * 2 })));
    for (const p of people) fight(p, { x: 0, z: -11 }) && p.run(9);
    expect(new Set(people.map((p) => p.nerves.hideout?.id)).size).toBe(5);
  });

  it("whoever hides in a shop is really in there, and comes out by the door", () => {
    for (const house of OPEN_HOUSES) {
      const h = new Hideouts();
      h.isOpen = (o) => o === house;
      const p = new Person(h, calm({ x: 0, z: house.at[2] }));
      // Danger next to every pile of crates: only the shop is left
      Object.assign(p.s, { danger: true, standing: "feared", hero: { x: 0, z: house.at[2] + (house.at[2] < -8 ? 9 : -9) }, foes: [] });
      p.run(12);
      if (p.nerves.hideout?.house) expect(isIndoors(house, p.s.at)).toBe(true);
      const crossed: number[] = [];
      Object.assign(p.s, { danger: false, hero: { x: 0, z: 60 } });
      p.run(40, () => Math.abs(p.s.at.x - house.at[0]) < 0.1 && crossed.push(Math.abs(p.s.at.z - house.at[2])));
      expect(p.nerves.isCalm).toBe(true);
      for (const off of crossed) expect(off).toBeLessThan(0.3);
    }
  });

  it("closed houses: nobody runs into a wall", () => {
    const h = new Hideouts();
    h.isOpen = () => false;
    const people = Array.from({ length: 8 }, (_, i) => new Person(h, calm({ x: 0, z: -10 - i })));
    for (const p of people) fight(p, { x: 0, z: -2 }) && p.run(8);
    expect(people.every((p) => !p.nerves.hideout?.house)).toBe(true);
    expect(people.filter((p) => !p.nerves.hideout && p.wish.move === "Cower").length).toBe(2); // six places, eight people: down where they stand
  });

  it("a robot finds them: they run again, to another place", () => {
    const h = new Hideouts();
    h.isOpen = () => false;
    const p = new Person(h, calm({ x: 0, z: -12 }));
    fight(p, { x: 0, z: -4 });
    p.run(8);
    const first = p.nerves.hideout?.id;
    p.s.foes = [{ x: p.s.at.x + 1, z: p.s.at.z - 1 }];
    p.run(3);
    expect(p.nerves.hideout?.id).not.toBe(first);
  });

  it("a loved hero: they cheer when he gets one, and applaud when it's over", () => {
    const h = new Hideouts();
    h.isOpen = () => false;
    const p = new Person(h, { ...calm({ x: 0, z: -14 }), standing: "loved" });
    fight(p, { x: 1, z: -5 });
    p.run(8);
    expect(["Cheer", "Clap", "Film"]).toContain(p.wish.move);
    p.s.scored = true;
    p.run(DT);
    p.s.scored = false;
    p.run(1);
    expect(p.wish.move).toBe("Cheer");
    peace(p);
    p.run(2.5);
    expect([p.nerves.state, ["Clap", "Cheer", "Film"].includes(p.wish.move)]).toEqual(["look", true]);
  });

  it("a feared one: hands up until he goes, then away, and not again right after", () => {
    const p = new Person(new Hideouts(), { ...calm({ x: 0, z: -12 }), standing: "feared", hero: { x: 0, z: -10 } });
    expect(p.run(4).wish.move).toBe("HandsUp");
    p.s.hero = { x: 0, z: 4 };
    p.run(0.2);
    expect([p.nerves.state, p.wish.runs]).toEqual(["back", true]);
    p.s.hero = { x: p.s.at.x, z: p.s.at.z + 1 };
    expect(p.run(1).wish.move).not.toBe("HandsUp");
  });

  it("a feared one's fight: they stay in until he's gone", () => {
    const p = new Person(new Hideouts(), { ...calm({ x: 1, z: -12 }), standing: "feared" });
    fight(p, { x: 0, z: -4 });
    p.run(10);
    expect(p.nerves.state).toBe("hide");
    peace(p);
    p.s.hero = { x: p.s.at.x + 6, z: p.s.at.z };
    expect(p.run(20).nerves.state).toBe("hide");
    p.s.hero = { x: 0, z: 40 };
    expect(p.run(30).nerves.isCalm).toBe(true);
  });

  it("time on the sign", () => {
    expect([fightTime(0.2), fightTime(42.4), fightTime(60), fightTime(252)]).toEqual(["1 SEC", "42 SEC", "1 MIN 0 SEC", "4 MIN 12 SEC"]);
  });
  it("comes out sooner for somebody they love than for somebody they fear", () => {
    expect(NERVES.quiet.loved[1]).toBeLessThan(NERVES.quiet.feared[0]);
  });
});

describe("ways", () => {
  const crosses = (path: Spot2[], from: Spot2) => {
    const bad: string[] = [];
    let a = from;
    for (const b of path) {
      for (let t = 0; t <= 1; t += 0.02) {
        const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
        for (const h of OPEN_HOUSES) {
          const [x, z] = toHouse(h, p.x, p.z);
          if (Math.abs(x) < 0.12 && Math.abs(z) > 0.3 && Math.abs(z) < h.halfWidth) bad.push(`${h.name} wall ${z.toFixed(1)}`);
        }
        for (const [x, z] of CRATES) if (Math.hypot(p.x - x, p.z - z) < 1.08) bad.push(`crates ${x}`);
      }
      a = b;
    }
    return bad;
  };
  /** Trouble at any moment: wherever they are, they find a way that isn't through something. */
  it("nobody walks through a wall or a crate, whatever happens when", () => {
    const bad: string[] = [];
    let seed = 5;
    const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let round = 0; round < 150; round++) {
      const s: Sight = { ...calm({ x: chance() < 0.5 ? -1.35 : 2.75, z: -4 - chance() * 14 }) };
      const n = new Nerves(new Hideouts(), chance);
      let [path, step]: [Spot2[] | null, number] = [null, 0];
      let left = 0;
      for (let t = 0; t < 60; t += DT) {
        if ((left -= DT) < 0) {
          left = 0.5 + chance() * 9;
          const kind = chance();
          s.standing = chance() < 0.4 ? "feared" : chance() < 0.5 ? "loved" : "nobody";
          s.danger = kind < 0.6;
          s.isYard = kind < 0.2;
          s.hero = s.isYard ? { x: 0, z: 30 } : chance() < 0.3 ? { x: s.at.x + 1.5, z: s.at.z + 1 } : { x: chance() * 4 - 2, z: -chance() * 20 };
          s.foes = s.danger && chance() < 0.8 ? [{ x: s.isYard ? 2 : chance() * 6 - 3, z: s.isYard ? 34 : -chance() * 20 }] : [];
        }
        s.arrived = path !== null && step >= path.length;
        const wish = n.update(DT, s, () => ({ x: 1.35, z: Math.max(-18, Math.min(-4, s.at.z)) }));
        if (wish.path !== path) {
          [path, step] = [wish.path, 0];
          if (path) bad.push(...crosses(path, s.at).map((b) => `${n.state} ${n.hideout?.id}: ${b} from ${s.at.x.toFixed(1)} ${s.at.z.toFixed(1)}`));
        }
        const goal = path?.[step];
        if (!goal) continue;
        const at = s.at as Spot2;
        const d = Math.hypot(goal.x - at.x, goal.z - at.z);
        const go = Math.min(d, (wish.runs ? 5 : 1.4) * DT);
        if (d > 1e-6) [at.x, at.z] = [at.x + ((goal.x - at.x) / d) * go, at.z + ((goal.z - at.z) / d) * go];
        if (d - go < 0.05) step++;
      }
    }
    expect([...new Set(bad)].slice(0, 12)).toEqual([]);
  });

  it("a fight in the yard: a loved hero's crowd comes to the gate, cheers, and claps when he comes out", () => {
    const h = new Hideouts();
    const people = [0, 1, 2, 3, 4].map((i) => new Person(h, { ...calm({ x: 1.35, z: -4 - i * 3 }), standing: "loved" }));
    for (const p of people) Object.assign(p.s, { danger: true, isYard: true, foes: [{ x: 0, z: 34 }], hero: { x: 0, z: 30 } }) && p.run(18);
    expect(people.map((p) => p.nerves.state)).toEqual(Array(5).fill("gawk"));
    expect(new Set(people.map((p) => p.nerves.hideout?.id)).size).toBe(5);
    for (const p of people) Object.assign(p.s, { danger: false, isYard: false, foes: [], hero: { x: 0, z: 24 } }) && p.run(4);
    expect(people.every((p) => p.nerves.state === "look" && ["Clap", "Cheer", "Film"].includes(p.wish.move))).toBe(true);
    for (const p of people) p.run(60);
    expect(people.every((p) => p.nerves.isCalm)).toBe(true);
  });

  it("nobody comes to watch somebody they fear", () => {
    const p = new Person(new Hideouts(), { ...calm({ x: 1.35, z: -4 }), standing: "feared" });
    Object.assign(p.s, { danger: true, isYard: true, foes: [{ x: 0, z: 34 }], hero: { x: 0, z: 30 } });
    expect(p.run(10).nerves.isCalm).toBe(true);
  });

  it.each(["visit", "gawk"])("he turns out to be somebody to fear, during a %s: they leave once, and don't come back for more", (state) => {
    const p = new Person(new Hideouts(), { ...calm({ x: 1.35, z: -4 }), standing: "loved" });
    Object.assign(p.s, { danger: true, isYard: true, foes: [{ x: 0, z: 34 }], hero: { x: 0, z: 30 } });
    for (let i = 0; i < 400 && p.nerves.state !== state; i++) p.run(0.1);
    expect(p.nerves.state).toBe(state);
    p.s.standing = "feared";
    let changes = 0;
    for (let i = 0, was = p.nerves.state; i < 600; i++) {
      p.run(1 / 60);
      if (p.nerves.state !== was) changes++;
      was = p.nerves.state;
    }
    expect(changes).toBeLessThanOrEqual(2);
    expect(p.nerves.state).toMatch(/back|calm/);
  });

  it("he isn't feared anymore: hands down", () => {
    const p = new Person(new Hideouts(), { ...calm({ x: 0, z: -12 }), standing: "feared", hero: { x: 0, z: -10 } });
    p.run(2);
    p.s.standing = "loved";
    expect(p.run(0.2).nerves.state).toBe("back");
  });

  it("the danger walks around the crates: the second one doesn't crouch on top of the first", () => {
    const h = new Hideouts();
    h.isOpen = () => false;
    for (const turn of [0.3, 0.64, 0.9]) {
      const [a, b] = [{}, {}];
      const [x, z] = CRATES[2];
      const at = { x: x + 1, z: z - 2 };
      const one = h.take(a, at, { x, z: z + 8 }, "nobody", () => 0);
      const two = h.take(b, at, { x: x + Math.sin(turn) * 8, z: z + Math.cos(turn) * 8 }, "nobody", () => 0);
      expect(Math.hypot((one?.at.x ?? 0) - (two?.at.x ?? 0), (one?.at.z ?? 0) - (two?.at.z ?? 0))).toBeGreaterThan(0.84);
      h.leave(a);
      h.leave(b);
    }
  });
});
