import { describe, expect, it } from "vitest";
import { CRATES, fightTime, NERVES } from "../config/townReactionData";
import { isIndoors, OPEN_HOUSES } from "../config/townData";
import { behind, Hideouts, Nerves, passes, type Sight, type Spot2, type Wish } from "./nerves";

const DT = 1 / 30;
const calm = (at: Spot2): Sight => ({ at: { ...at }, hero: { x: 0, z: 40 }, foes: [], danger: false, standing: "nobody", scored: false, arrived: false });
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
