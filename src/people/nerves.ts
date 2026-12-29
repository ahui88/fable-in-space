// NERVES — how one person in the street takes a fight. Only decides; passersby.ts does the walking.
//
//   calm → flinch → flee → hide → look → back → calm
//   and, for a feared hero who comes too near: surrender (hands up until he's gone)
//
// No Babylon in here, so the rules can be tested on their own.

import { CRATE, CRATES, NERVES, WAY_IN, WINDOWS, type Standing } from "../config/townReactionData";
import { OPEN_HOUSES, toTown, type OpenHouse } from "../config/townData";
import type { Move } from "./crowd";
import { between, type Chance } from "./random";

export interface Spot2 {
  x: number;
  z: number;
}
export type State = "calm" | "flinch" | "flee" | "hide" | "look" | "back" | "surrender";

/** What this person knows right now. */
export interface Sight {
  at: Spot2;
  hero: Spot2;
  foes: readonly Spot2[];
  /** A fight, or shots. */
  danger: boolean;
  standing: Standing;
  /** The hero just finished one off. */
  scored: boolean;
  /** Got where they wanted to go. */
  arrived: boolean;
}

/** What they want. */
export interface Wish {
  /** Where to, one point after the other. Null: stay. */
  path: Spot2[] | null;
  runs: boolean;
  move: Move;
  /** What they look at. */
  look: Spot2 | null;
}

export interface Hideout {
  id: string;
  house: OpenHouse | null;
  crate: Spot2 | null;
  side: number;
  /** Behind a window: near enough to lean on the glass. */
  glass: boolean;
  at: Spot2;
}

const far = (a: Spot2, b: Spot2) => Math.hypot(a.x - b.x, a.z - b.z);
const spot = ([x, z]: readonly [number, number]): Spot2 => ({ x, z });

/** Every place to hide, and who has it. All people in the street share one. */
export class Hideouts {
  private readonly all: Hideout[] = [
    ...CRATES.flatMap((c, i) => [-1, 1].map((side) => ({ id: `crates ${i} ${side}`, house: null, crate: spot(c), side, glass: false, at: spot(c) }))),
    ...OPEN_HOUSES.flatMap((house) => (WINDOWS[house.name] ?? []).map((w, i) => ({ id: `${house.name} ${i}`, house, crate: null, side: 0, glass: w.glass, at: spot(toTown(house, w.at)) }))),
  ];
  private readonly taken = new Map<string, object>();

  /** Which houses are open. Before they've loaded, nobody can run inside. */
  isOpen: (house: OpenHouse) => boolean = () => true;

  /** The best one that's free, from here and with the danger there. */
  take(who: object, at: Spot2, danger: Spot2, standing: Standing, chance: Chance, not: string | null = null): Hideout | null {
    let best: Hideout | null = null;
    let least = Infinity;
    for (const h of this.all) {
      if (this.taken.has(h.id) || h.id === not || (h.house && !this.isOpen(h.house))) continue;
      const to = h.crate ? { ...h, at: behind(h.crate, h.side, danger) } : h;
      const door = h.house ? spot(toTown(h.house, WAY_IN[0])) : to.at;
      let cost = far(at, door) + chance() * 3;
      if (far(to.at, danger) < NERVES.tooClose[standing]) cost += 25;
      if (passes(at, door, danger) < 3) cost += 14;
      if (h.house) cost += standing === "loved" ? 9 : standing === "feared" ? -3 : 1.5;
      if (cost < least) [best, least] = [to, cost];
    }
    if (best) this.taken.set(best.id, who);
    return best;
  }

  leave(who: object): void {
    for (const [id, w] of this.taken) if (w === who) this.taken.delete(id);
  }
}

/** On the other side of the crates. */
export function behind(crate: Spot2, side: number, danger: Spot2): Spot2 {
  const d = Math.max(0.01, far(crate, danger));
  const [x, z] = [(crate.x - danger.x) / d, (crate.z - danger.z) / d];
  return { x: crate.x + x * CRATE.behind - z * side * CRATE.beside, z: crate.z + z * CRATE.behind + x * side * CRATE.beside };
}

/** How near the straight way from a to b comes to p. */
export function passes(a: Spot2, b: Spot2, p: Spot2): number {
  const [x, z] = [b.x - a.x, b.z - a.z];
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.z - a.z) * z) / Math.max(1e-6, x * x + z * z)));
  return Math.hypot(a.x + x * t - p.x, a.z + z * t - p.z);
}

/** The first moment behind the crates: down, whoever you are. Seconds. */
const DOWN = 0.6;
const inside = (h: OpenHouse): Spot2[] => WAY_IN.map((p) => spot(toTown(h, p)));

export class Nerves {
  state: State = "calm";
  hideout: Hideout | null = null;
  private time = 0;
  private wait = 0;
  private quiet = 0;
  private bothered = 0;
  private hands = 0;
  private hurries = false;
  private path: Spot2[] | null = null;
  private move: Move = "Walk";
  private untilNext = 0;

  constructor(private readonly hideouts: Hideouts, private readonly chance: Chance = Math.random) {}

  get isCalm(): boolean {
    return this.state === "calm";
  }
  get isIndoors(): boolean {
    return this.hideout?.house != null && (this.state === "hide" || this.state === "look");
  }

  /** Forget everything: another day, another place. */
  reset(): void {
    this.hideouts.leave(this);
    this.hideout = null;
    this.path = null;
    this.state = "calm";
    this.hands = 0;
  }

  /** @param home where they get back onto their way */
  update(dt: number, s: Sight, home: () => Spot2): Wish {
    this.time += dt;
    this.hands = Math.max(0, this.hands - dt);
    const threat = this.threat(s);
    const isNear = s.danger && [s.hero, ...s.foes].some((p) => far(p, s.at) < (s.foes.length ? NERVES.alarm : NERVES.shot.near));
    const isFeared = s.standing === "feared";
    const meets = isFeared && this.hands === 0 && far(s.hero, s.at) < NERVES.handsUp;

    switch (this.state) {
      case "calm":
      case "back":
        if (isNear) this.go("flinch", between(this.chance, ...NERVES.flinch));
        else if (meets) this.go("surrender");
        else if (this.state === "back" && s.arrived) this.go("calm");
        break;
      case "flinch":
        if (this.time > this.wait) this.flee(s, threat);
        break;
      case "flee":
        if (s.arrived || this.time > NERVES.tired) this.hide();
        else if (meets && !this.hideout?.house) this.go("surrender");
        break;
      case "hide": {
        const isFound = !this.hideout?.house && (far(threat, s.at) < NERVES.found || this.isSeen(s.at, threat));
        this.bothered = s.danger && isFound ? this.bothered + dt : 0;
        this.quiet = isNear || (isFeared && far(s.hero, s.at) < NERVES.gone) ? 0 : this.quiet + dt;
        if (meets && far(s.hero, s.at) < NERVES.handsUp) this.go("surrender");
        else if (this.bothered > NERVES.patience) this.flee(s, threat, this.hideout?.id ?? null);
        else if (this.quiet > this.wait) this.go("look", between(this.chance, ...NERVES.look[s.standing]));
        else this.watch(dt, s, threat);
        break;
      }
      case "look":
        if (isNear) this.go("hide");
        else if (meets) this.go("surrender");
        else if (this.time > this.wait) this.leave(home);
        else this.lookAround(dt, s);
        break;
      case "surrender":
        if (far(s.hero, s.at) > NERVES.handsDown) {
          this.hands = NERVES.handsAgain;
          if (s.danger) this.flee(s, threat);
          else {
            this.hurries = true;
            this.leave(home);
          }
        }
        break;
    }
    return this.wish(s, threat);
  }

  /** Who they're afraid of. */
  private threat(s: Sight): Spot2 {
    if (s.standing === "feared" || s.foes.length === 0) return s.hero;
    return s.foes.reduce((a, b) => (far(a, s.at) < far(b, s.at) ? a : b));
  }

  /** The danger has walked around the crates. */
  private isSeen(at: Spot2, threat: Spot2): boolean {
    const c = this.hideout?.crate;
    if (!c || far(threat, at) > 9) return false;
    return (threat.x - c.x) * (at.x - c.x) + (threat.z - c.z) * (at.z - c.z) > 0.35 * far(threat, c) * far(at, c);
  }

  private go(state: State, wait = 0): void {
    this.state = state;
    this.time = 0;
    this.wait = wait;
    this.quiet = this.bothered = this.untilNext = 0;
    if (state === "calm") {
      this.path = null;
      this.hurries = false;
    }
  }

  private flee(s: Sight, threat: Spot2, not: string | null = null): void {
    const out = this.isIndoors ? this.wayOut() : [];
    this.hideouts.leave(this);
    this.hideout = this.hideouts.take(this, s.at, threat, s.standing, this.chance, not);
    this.go("flee");
    const h = this.hideout;
    this.path = h ? [...out, ...(h.house ? this.wayIn(h, h.house) : [h.at])] : null;
    if (!h) this.hide(); // no room anywhere: down, right here
  }

  private wayIn(h: Hideout, house: OpenHouse): Spot2[] {
    const way = inside(house);
    const [x, z] = [way[2].x, h.at.z];
    return [...way, { x, z }, h.at];
  }
  private wayOut(): Spot2[] {
    const h = this.hideout;
    return h?.house ? this.wayIn(h, h.house).slice(0, -1).reverse() : [];
  }

  private hide(): void {
    const { quiet } = NERVES;
    this.go("hide", 0);
    this.path = null;
    this.wait = between(this.chance, ...quiet[this.standing]);
  }
  private standing: Standing = "nobody";

  private leave(home: () => Spot2): void {
    const out = this.isIndoors ? this.wayOut() : [];
    this.hideouts.leave(this);
    this.hideout = null;
    this.go("back");
    this.path = [...out, home()];
  }

  /** While it lasts. */
  private watch(dt: number, s: Sight, threat: Spot2): void {
    const h = this.hideout;
    if (h?.house) return void (this.move = h.glass ? "Peek" : "Nervous");
    if (s.standing !== "loved" || far(threat, s.at) < NERVES.tooClose.loved - 1 || !h) return void (this.move = "Cower");
    if (s.scored) {
      this.move = "Cheer";
      this.untilNext = 3.2;
    }
    this.next(dt, ["Cheer", "Clap", "Film", "Cheer"]);
  }

  /** When it's over. */
  private lookAround(dt: number, s: Sight): void {
    if (this.isIndoors) this.move = this.hideout?.glass ? "Peek" : "Nervous";
    else if (s.standing === "loved" && far(s.hero, s.at) < NERVES.applause) this.next(dt, ["Clap", "Cheer", "Clap", "Film"]);
    else this.move = "Nervous";
  }

  private next(dt: number, moves: Move[]): void {
    this.untilNext -= dt;
    if (this.untilNext > 0 && moves.includes(this.move)) return;
    this.untilNext = between(this.chance, ...NERVES.watch);
    this.move = moves[Math.floor(this.chance() * moves.length)];
  }

  private wish(s: Sight, threat: Spot2): Wish {
    this.standing = s.standing;
    const stay = (move: Move, look: Spot2 | null): Wish => ({ path: null, runs: false, move, look });
    switch (this.state) {
      case "calm":
        return stay("Walk", null);
      case "flinch":
        return stay("Stand", threat);
      case "flee":
        return { path: this.path, runs: true, move: "Run", look: null };
      case "back":
        return { path: this.path, runs: this.hurries, move: this.hurries ? "Run" : "Walk", look: null };
      case "surrender":
        return stay("HandsUp", s.hero);
      case "hide":
        return stay(this.time < DOWN && !this.isIndoors ? "Cower" : this.move, this.move === "Cower" || this.isIndoors ? threat : s.standing === "loved" ? s.hero : threat);
      case "look":
        return stay(this.move, s.hero);
    }
  }
}
