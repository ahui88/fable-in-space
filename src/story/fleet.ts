// FLEET — your one ship: its parts, how often it has won, and who's waiting out there. Rules only.

import { COMPANY, NAN_HELPS, PART_IDS, PART_PRICES, PARTS, ENCOUNTERS, NEWER_AT, patrolWaves, TOW, type CraftKind, type EncounterId, type PartId } from "../config/flightData";
import type { ShipStats } from "../flight/dogfight";
import type { PlanetId } from "../config/storyData";
import type { StoryState } from "./story";

export class Fleet {
  /** 0..3 for each part. */
  parts: Record<PartId, number> = { hull: 0, engine: 0, guns: 0, junk: 0 };
  wins = 0;
  patrols = 0;
  /** Has met anyone out there yet. */
  hasMet = false;
  /** The wall of ships around Head Office is gone. */
  hasBroken = false;
  /** Tries at the blockade, and how far they got. */
  tries = 0;
  reached = 0;
  /** Who is waiting out there until you fight or pay. */
  waiting: EncounterId | null = null;
  /** Nobody follows you twice in a row. */
  private wasQuiet = true;

  constructor(private readonly s: StoryState) {}

  get stats(): ShipStats {
    const at = (id: PartId) => PARTS[id].values[this.parts[id]];
    return { hull: at("hull") + this.extraHull, speed: at("engine"), damage: at("guns"), junk: at("junk") + (this.s.crew.has("tilly") ? 1 : 0), luck: this.s.crew.has("lou") ? 0.15 : 0 };
  }

  /** What Nan has welded on, until the blockade is broken. */
  get extraHull(): number {
    return this.hasBroken ? 0 : Math.min(NAN_HELPS.most, Math.floor(this.tries / 2)) * NAN_HELPS.hull;
  }

  /** How the ship looks inside: 1 = junker, 2 = patched up, 3 = flagship. */
  get condition(): 1 | 2 | 3 {
    const done = PART_IDS.reduce((n, id) => n + this.parts[id], 0);
    return done >= NEWER_AT[1] ? 3 : done >= NEWER_AT[0] ? 2 : 1;
  }

  price(id: PartId): number | null {
    return PART_PRICES[this.parts[id]] ?? null;
  }

  buy(id: PartId): boolean {
    const price = this.price(id);
    if (price === null || this.s.credits < price) return false;
    this.s.credits -= price;
    this.parts[id]++;
    return true;
  }

  /** Who comes along on this flight. @param luck 0..1 */
  meet(luck: number, to?: PlanetId): EncounterId | null {
    if (to === "office" && !this.hasBroken) return "blockade";
    if (this.s.stage !== "done") return null;
    if (this.waiting) return this.waiting; // turning back doesn't make them go away
    if (this.hasMet && (!this.wasQuiet || luck >= COMPANY)) {
      this.wasQuiet = true;
      return null;
    }
    this.hasMet = true;
    this.wasQuiet = false;
    // The casino holds your debt until its quest is over. After that it's everyone else's turn, the easy ones first.
    const company = this.s.final === "done" ? "late" : "escort";
    this.waiting = this.s.trip !== "done" ? "repo" : this.wins >= 3 && this.wins % 2 ? company : "pirates";
    return this.waiting;
  }

  toll(id: EncounterId): number {
    return Math.round(ENCOUNTERS[id].toll * (this.s.crew.has("vesper") ? 0.5 : 1));
  }

  payToll(id: EncounterId): void {
    this.waiting = null;
    this.s.credits = Math.max(0, this.s.credits - this.toll(id));
  }

  waves(id: EncounterId): CraftKind[][] {
    // At the blockade you go on where you were stopped.
    return id === "patrol" ? patrolWaves(this.patrols) : id === "blockade" ? ENCOUNTERS.blockade.waves.slice(this.reached) : ENCOUNTERS[id].waves;
  }

  /** @returns credits earned */
  won(id: EncounterId): number {
    const pay = Math.round((ENCOUNTERS[id].pay + (id === "patrol" ? Math.min(10, this.patrols) * 8 : 0)) * this.s.love.jobFactor);
    this.wins++;
    this.waiting = null;
    if (id === "blockade") this.hasBroken = true;
    if (id === "patrol") this.patrols++;
    this.s.credits += pay;
    this.s.deed("wonDogfight");
    return pay;
  }

  /** Somebody had to tow you. @param wave how many waves were beaten @returns the bill */
  lost(id: EncounterId, wave: number): number {
    this.waiting = null;
    if (id === "blockade") {
      this.tries++;
      this.reached = Math.min(ENCOUNTERS.blockade.waves.length - 1, this.reached + Math.max(0, wave));
    }
    if (this.s.crew.has("pip")) return 0;
    const bill = Math.min(TOW, Math.floor(this.s.credits / 2));
    this.s.credits -= bill;
    return bill;
  }

  toJSON(): Record<string, unknown> {
    const { parts, wins, patrols, hasMet, hasBroken, wasQuiet, tries, reached, waiting } = this;
    return { parts, wins, patrols, hasMet, hasBroken, wasQuiet, tries, reached, waiting };
  }

  /** Anything missing or strange keeps its starting value. */
  load(saved: unknown): void {
    if (typeof saved !== "object" || saved === null) return;
    const x = saved as Record<string, unknown>;
    const whole = (n: unknown, most: number) => (typeof n === "number" && Number.isFinite(n) ? Math.floor(Math.min(most, Math.max(0, n))) : 0);
    for (const id of PART_IDS) this.parts[id] = whole((x.parts as Record<string, unknown> | null)?.[id], PART_PRICES.length);
    this.wins = whole(x.wins, 1e6);
    this.patrols = whole(x.patrols, 1e6);
    this.hasMet = x.hasMet === true;
    this.hasBroken = x.hasBroken === true;
    this.wasQuiet = x.wasQuiet !== false;
    this.tries = whole(x.tries, 999);
    this.reached = whole(x.reached, ENCOUNTERS.blockade.waves.length - 1);
    if (typeof x.waiting === "string" && ["repo", "pirates", "escort", "late"].includes(x.waiting)) this.waiting = x.waiting as EncounterId;
  }
}
