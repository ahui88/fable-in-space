// NERVES — how one person in the street takes a fight. Only decides; passersby.ts does the walking.
//
//   calm → flinch → flee → hide → look → back → calm
//   surrender: a feared hero came too near. Hands up until he's gone
//   visit → gawk → look: a fight in the yard, behind the gate. Safe to watch!
//
// No Babylon in here, so the rules can be tested on their own.

import { CRATE, CRATES, GATE, NERVES, WAY_IN, WINDOWS, type Standing } from "../config/townReactionData";
import { OPEN_HOUSES, toHouse, toTown, type OpenHouse } from "../config/townData";
import type { Move } from "./crowd";
import { between, type Chance } from "./random";

export interface Spot2 {
  x: number;
  z: number;
}
export type State = "calm" | "flinch" | "flee" | "hide" | "look" | "back" | "surrender" | "visit" | "gawk";

/** What this person knows right now. */
export interface Sight {
  at: Spot2;
  hero: Spot2;
  foes: readonly Spot2[];
  /** A fight, or shots. */
  danger: boolean;
  /** All of it behind the shut gate. */
  isYard: boolean;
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
  /** At the gate, to watch. */
  isGate: boolean;
  /** Behind a window: near enough to lean on the glass. */
  glass: boolean;
  at: Spot2;
}

const far = (a: Spot2, b: Spot2) => Math.hypot(a.x - b.x, a.z - b.z);
const spot = ([x, z]: readonly [number, number]): Spot2 => ({ x, z });

/** Every place to hide, and who has it. All people in the street share one. */
export class Hideouts {
  private readonly all: Hideout[] = [
    ...CRATES.flatMap((c, i) => [-1, 1].map((side) => ({ id: `crates ${i} ${side}`, house: null, crate: spot(c), side, isGate: false, glass: false, at: spot(c) }))),
    ...OPEN_HOUSES.flatMap((house) => (WINDOWS[house.name] ?? []).map((w, i) => ({ id: `${house.name} ${i}`, house, crate: null, side: 0, isGate: false, glass: w.glass, at: spot(toTown(house, w.at)) }))),
    ...GATE.spots.map((s, i) => ({ id: `gate ${i}`, house: null, crate: null, side: 0, isGate: true, glass: false, at: spot(s) })),
  ];
  private readonly taken = new Map<string, { who: object; at: Spot2 }>();

  /** Which houses are open. Before they've loaded, nobody can run inside. */
  isOpen: (house: OpenHouse) => boolean = () => true;

  /** The best one that's free, from here and with the danger there. */
  take(who: object, at: Spot2, danger: Spot2, standing: Standing, chance: Chance, not: string | null = null): Hideout | null {
    let best: Hideout | null = null;
    let least = Infinity;
    for (const h of this.all) {
      if (h.isGate || this.taken.has(h.id) || h.id === not || (h.house && !this.isOpen(h.house))) continue;
      const to = h.crate ? { ...h, at: behind(h.crate, h.side, danger) } : h;
      const door = h.house ? spot(toTown(h.house, WAY_IN[0])) : to.at;
      let cost = far(at, door) + chance() * 3;
      if (far(to.at, danger) < NERVES.tooClose[standing]) cost += 25;
      if (passes(at, door, danger) < 3) cost += 14;
      if ([...this.taken.values()].some((t) => far(t.at, to.at) < CRATE.apart)) cost += 40; // the danger moved, and with it the place behind the crates
      if (h.house) cost += standing === "loved" ? 9 : standing === "feared" ? -3 : 1.5;
      if (cost < least) [best, least] = [to, cost];
    }
    if (best) this.taken.set(best.id, { who, at: best.at });
    return best;
  }

  /** A place at the gate, if there's one left. */
  watch(who: object): Hideout | null {
    const free = this.all.find((h) => h.isGate && !this.taken.has(h.id)) ?? null;
    if (free) this.taken.set(free.id, { who, at: free.at });
    return free;
  }

  leave(who: object): void {
    for (const [id, t] of this.taken) if (t.who === who) this.taken.delete(id);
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
const inTown = (h: OpenHouse, x: number, z: number): Spot2 => spot(toTown(h, [x, z]));
/** Which house they're in, or on the porch of. */
const houseAt = (at: Spot2): OpenHouse | null => OPEN_HOUSES.find((h) => {
  const [x, z] = toHouse(h, at.x, at.z);
  return x < h.porch && x > -h.depth && Math.abs(z) < h.halfWidth;
}) ?? null;
const IN = WAY_IN[WAY_IN.length - 1][0];

/** From here into the street: out by the door, or back through the square. */
export function wayOut(at: Spot2): Spot2[] {
  const house = houseAt(at);
  if (house) {
    const [x, z] = toHouse(house, at.x, at.z);
    const doors = [...WAY_IN].reverse().map((p) => spot(toTown(house, p)));
    return x < 0 ? [inTown(house, IN, z), ...doors] : doors.slice(1);
  }
  return [...GATE.way].reverse().filter(([, z]) => at.z > 1 && z < at.z - 0.5).map(spot);
}

/** The whole way to a hiding place, by doors and around crates. */
export function wayTo(at: Spot2, h: Hideout): Spot2[] {
  const from = houseAt(at);
  if (h.house && from === h.house) {
    const [x, z] = toHouse(from, at.x, at.z);
    const [, to] = toHouse(from, h.at.x, h.at.z);
    return [...(x < 0 ? [inTown(from, IN, z)] : [inTown(from, WAY_IN[1][0], 0), inTown(from, IN, 0)]), inTown(from, IN, to), h.at];
  }
  const out = wayOut(at);
  if (h.isGate) return around(at, [...(from || at.z <= 1 ? out : []), ...GATE.way.filter(([, z]) => z > at.z + 0.5).map(spot), h.at]);
  if (!h.house) return around(at, [...out, h.at]);
  const [, to] = toHouse(h.house, h.at.x, h.at.z);
  return around(at, [...out, ...WAY_IN.map((p) => spot(toTown(h.house as OpenHouse, p))), inTown(h.house, IN, to), h.at]);
}

/** One more corner wherever the way would go through a stack of crates. */
export function around(at: Spot2, path: Spot2[]): Spot2[] {
  const out: Spot2[] = [];
  let from = at;
  for (const to of path) {
    const corners: { d: number; p: Spot2 }[] = [];
    for (const [x, z] of CRATES) {
      const c = { x, z };
      if (passes(from, to, c) >= CRATE.around) continue;
      const l = far(from, to) || 1;
      const [dx, dz] = [(to.x - from.x) / l, (to.z - from.z) / l];
      const side = (x - from.x) * dz - (z - from.z) * dx > 0 ? -1 : 1; // the side they pass on anyway
      const p = { x: x + dz * side * CRATE.around * 1.45, z: z - dx * side * CRATE.around * 1.45 };
      if (far(p, from) > 0.5 && far(p, to) > 0.5) corners.push({ d: far(from, p), p });
    }
    out.push(...corners.sort((a, b) => a.d - b.d).map((c) => c.p), to);
    from = to;
  }
  return out;
}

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
  private standing: Standing = "nobody";
  /** This fight in the yard: seconds until they've heard it. Null: not asked yet. Infinity: don't care. */
  private hears: number | null = null;

  constructor(private readonly hideouts: Hideouts, private readonly chance: Chance = Math.random) {}

  get isCalm(): boolean {
    return this.state === "calm";
  }
  /** Behind a window. */
  get isIndoors(): boolean {
    return this.hideout?.house != null && (this.state === "hide" || this.state === "look");
  }

  /** Forget everything: another day, another place. */
  reset(): void {
    this.hideouts.leave(this);
    this.hideout = null;
    this.state = "calm";
    this.path = null;
    this.hands = 0;
    this.hears = null;
  }

  /** @param home where they get back onto their way */
  update(dt: number, s: Sight, home: () => Spot2): Wish {
    this.time += dt;
    this.hands = Math.max(0, this.hands - dt);
    this.standing = s.standing;
    const threat = this.threat(s);
    const isNear = s.danger && !s.isYard && [s.hero, ...s.foes].some((p) => far(p, s.at) < (s.foes.length ? NERVES.alarm : NERVES.shot.near));
    const isFeared = s.standing === "feared";
    const meets = isFeared && this.hands === 0 && far(s.hero, s.at) < NERVES.handsUp;
    const goes = this.isCurious(dt, s);

    switch (this.state) {
      case "calm":
      case "back":
        if (isNear) this.go("flinch", between(this.chance, ...NERVES.flinch));
        else if (meets) this.go("surrender");
        else if (goes) this.visit(s);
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
        this.bothered = isNear && isFound ? this.bothered + dt : 0;
        this.quiet = isNear || (isFeared && far(s.hero, s.at) < NERVES.gone) ? 0 : this.quiet + dt;
        if (meets) this.go("surrender");
        else if (this.bothered > NERVES.patience) this.flee(s, threat, this.hideout?.id ?? null);
        else if (this.quiet > this.wait) this.go("look", between(this.chance, ...NERVES.look[s.standing]));
        else this.watch(dt, s, threat);
        break;
      }
      case "visit":
        if (isNear) this.go("flinch", 0.1);
        else if (isFeared) this.shun(s, home);
        else if (!s.isYard) this.leave(s, home);
        else if (s.arrived) this.go("gawk", between(this.chance, 0.8, 2.5));
        break;
      case "gawk":
        this.quiet = s.isYard ? 0 : this.quiet + dt;
        if (isNear) this.go("flinch", 0.1);
        else if (isFeared) this.shun(s, home);
        else if (this.quiet > this.wait) this.go("look", between(this.chance, ...GATE.look[s.standing]));
        else if (s.standing === "loved") this.cheer(dt, s);
        else this.next(dt, ["Film", "Nervous", "Stand"]);
        break;
      case "look":
        if (isNear) this.go(this.hideout?.isGate ? "flinch" : "hide");
        else if (meets) this.go("surrender");
        else if (s.isYard && this.hideout?.isGate) this.go("gawk", 1); // the next round
        else if (this.time > this.wait) this.leave(s, home);
        else this.lookAround(dt, s);
        break;
      case "surrender":
        if (!isFeared) {
          // He changed. So they calm down
          if (isNear) this.go("flinch", 0.1);
          else this.leave(s, home);
        } else if (far(s.hero, s.at) > NERVES.handsDown) {
          this.hands = NERVES.handsAgain;
          if (isNear) this.flee(s, threat);
          else this.leave(s, home, true);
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

  /** A fight in the yard: each of them hears it once, and goes or doesn't. */
  private isCurious(dt: number, s: Sight): boolean {
    if (!s.isYard) return (this.hears = null) !== null;
    this.hears ??= this.chance() < GATE.curious[s.standing] ? between(this.chance, ...GATE.hears) : Infinity;
    this.hears -= dt;
    return this.hears < 0;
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
    this.hideouts.leave(this);
    this.hideout = this.hideouts.take(this, s.at, threat, s.standing, this.chance, not);
    this.go("flee");
    if (this.hideout) this.path = wayTo(s.at, this.hideout);
    else this.hide(); // no room anywhere: down, right here
  }

  private visit(s: Sight): void {
    this.hideouts.leave(this);
    this.hideout = this.hideouts.watch(this);
    if (!this.hideout) return void (this.hears = Infinity);
    this.go("visit");
    this.path = wayTo(s.at, this.hideout);
  }

  private hide(): void {
    this.go("hide", between(this.chance, ...NERVES.quiet[this.standing]));
    this.path = null;
  }

  private leave(s: Sight, home: () => Spot2, hurries = false): void {
    this.hideouts.leave(this);
    this.hideout = null;
    this.go("back");
    this.hurries = hurries;
    this.path = around(s.at, [...wayOut(s.at), home()]);
  }

  /** Not worth seeing from HIM. For this fight they've made up their mind. */
  private shun(s: Sight, home: () => Spot2): void {
    this.hears = Infinity;
    this.leave(s, home);
  }

  /** While it lasts. */
  private watch(dt: number, s: Sight, threat: Spot2): void {
    const h = this.hideout;
    if (h?.house) this.move = h.glass ? "Peek" : "Nervous";
    else if (s.standing !== "loved" || far(threat, s.at) < NERVES.tooClose.loved - 1 || !h) this.move = "Cower";
    else this.cheer(dt, s);
  }

  private cheer(dt: number, s: Sight): void {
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
    const stay = (move: Move, look: Spot2 | null): Wish => ({ path: null, runs: false, move, look });
    switch (this.state) {
      case "calm":
        return stay("Walk", null);
      case "flinch":
        return stay("Stand", threat);
      case "flee":
      case "visit":
        return { path: this.path, runs: true, move: "Run", look: null };
      case "back":
        return { path: this.path, runs: this.hurries, move: this.hurries ? "Run" : "Walk", look: null };
      case "surrender":
        return stay("HandsUp", s.hero);
      case "hide":
        return stay(this.time < DOWN && !this.isIndoors ? "Cower" : this.move, this.move === "Cower" || this.isIndoors || s.standing !== "loved" ? threat : s.hero);
      case "gawk":
      case "look":
        return stay(this.move, s.hero);
    }
  }
}
