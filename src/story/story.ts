// ─────────────────────────────────────────────────────────────────────────────
// STORY STATE — everything the galaxy knows about you: stage of the quest, morals,
// what each side thinks, money, scars. Plain data plus the rules that change it.
//
// Everything you do that matters goes through deed(). One place turns an act into
// good or evil, reputation, money and renown, so those can never disagree.
// ─────────────────────────────────────────────────────────────────────────────

import { DEEDS, FRIEND_PRICE, ITEMS, type Deed, type DeedId, type Ending, type Faction, type ItemId, type PersonId, type Stage, type StoryEvent } from "../config/storyData";
import { clamp } from "../core/math";

const STAGES: Stage[] = ["deliver", "listen", "yard", "choose", "finale", "wrapup", "done"];
const ENDINGS: (Ending | null)[] = [null, "miners", "company", "both"];
/** Dr. Maybe's bill, and the most she can find in your pockets. */
export const CLINIC_BILL = { credits: 25, share: 0.5 };

export class StoryState {
  name = "Courier";
  stage: Stage = "deliver";
  ending: Ending | null = null;
  /** -100 evil .. 100 good */
  good = 0;
  factions: Record<Faction, number> = { miners: 0, company: 0 };
  credits = 20;
  renown = 0;
  /** Times knocked out. Each leaves a mark. */
  scars = 0;
  /** What was clearly done, in order. */
  deeds: DeedId[] = [];
  items = new Set<ItemId>();
  /** What he has on. */
  worn = new Set<ItemId>();
  opinions: Partial<Record<PersonId, number>> = {};
  /** "person gesture": each kind changes someone's opinion once. */
  gestured = new Set<string>();
  /** The parcel has explained what it does. */
  heardParcel = false;

  /** Told after every change that the player should hear about. */
  onDeed: (deed: Deed) => void = () => {};
  onStage: (stage: Stage) => void = () => {};

  deed(id: DeedId): void {
    const known: Deed = DEEDS[id];
    // Small kindnesses and rudeness count a few times. After that, only the money changes hands.
    const isOld = known.counts !== undefined && this.deeds.filter((x) => x === id).length >= known.counts;
    const d: Deed = isOld ? { title: known.title, credits: known.credits } : known;
    this.good = clamp(this.good + (d.good ?? 0), -100, 100);
    this.factions.miners = clamp(this.factions.miners + (d.miners ?? 0), -100, 100);
    this.factions.company = clamp(this.factions.company + (d.company ?? 0), -100, 100);
    this.credits = Math.max(0, this.credits + (d.credits ?? 0));
    this.renown += d.renown ?? 0;
    this.deeds.push(id);
    if (this.deeds.length > 200) this.deeds.shift();
    this.onDeed(d);
  }

  /** Something happened in a conversation. Out-of-order events change nothing. */
  event(e: StoryEvent): void {
    if (e === "metPip" && this.stage === "deliver") this.goTo("listen");
    else if (e === "metDot" && this.stage === "listen") this.goTo("yard");
    else if (e === "wrappedUp" && this.stage === "wrapup") this.goTo("done");
    else if (this.stage === "choose" && (e === "choseCompany" || e === "choseMiners" || e === "choseBoth")) {
      this.ending = e === "choseCompany" ? "company" : e === "choseMiners" ? "miners" : "both";
      this.goTo("finale");
    }
  }

  /** The robots in the yard are beaten. */
  wonFight(): void {
    if (this.stage === "yard") {
      this.deed("clearedYard");
      this.goTo("choose");
    } else if (this.stage === "finale" && this.ending) {
      this.deed(this.ending === "miners" ? "finaleMiners" : this.ending === "company" ? "finaleCompany" : "finaleBoth");
      this.goTo("wrapup");
    }
  }

  /** @returns what the clinic charged */
  knockedOut(): number {
    this.scars++;
    const bill = Math.min(CLINIC_BILL.credits, Math.floor(this.credits * CLINIC_BILL.share));
    this.credits -= bill;
    return bill;
  }

  opinion(who: PersonId): number {
    return this.opinions[who] ?? 0;
  }

  changeOpinion(who: PersonId, by: number): void {
    this.opinions[who] = clamp(this.opinion(who) + by, -10, 10);
  }

  price(id: ItemId): number {
    return Math.round(ITEMS[id].price * (this.opinion("nessa") >= FRIEND_PRICE.opinion ? FRIEND_PRICE.factor : 1));
  }

  buy(id: ItemId): boolean {
    if (this.items.has(id) || this.credits < this.price(id)) return false;
    this.credits -= this.price(id);
    this.items.add(id);
    if (ITEMS[id].slot) this.wear(id, true);
    return true;
  }

  /** Put something on or take it off. Two hats don't fit on one head. */
  wear(id: ItemId, on: boolean): void {
    const { slot } = ITEMS[id];
    if (!slot || !this.items.has(id)) return;
    for (const other of [...this.worn]) if (ITEMS[other].slot === slot) this.worn.delete(other);
    if (on) this.worn.add(id);
  }

  get extraHealth(): number {
    return (this.items.has("warranty") ? 25 : 0) + (this.items.has("lunch") ? 15 : 0);
  }

  /** What people call you. */
  get title(): string {
    if (this.renown < 10) return "Nobody";
    if (this.stage !== "done") return "Somebody";
    return this.ending === "miners" ? "Friend of the Working Person" : this.ending === "company" ? "Employee of the Month" : "Freelance Consultant";
  }

  private goTo(stage: Stage): void {
    this.stage = stage;
    this.onStage(stage);
  }

  toJSON(): Record<string, unknown> {
    const { name, stage, ending, good, factions, credits, renown, scars, deeds, items, worn, opinions, gestured, heardParcel } = this;
    return { name, stage, ending, good, factions, credits, renown, scars, deeds, items: [...items], worn: [...worn], opinions, gestured: [...gestured], heardParcel };
  }

  /** Reads a save. Anything missing or strange keeps its starting value. */
  static from(saved: unknown): StoryState {
    const s = new StoryState();
    if (typeof saved !== "object" || saved === null) return s;
    const v = saved as Record<string, unknown>;
    const number = (x: unknown, fallback: number, low = -Infinity, high = Infinity) => (typeof x === "number" && Number.isFinite(x) ? clamp(x, low, high) : fallback);
    if (typeof v.name === "string" && v.name.trim()) s.name = v.name.slice(0, 20);
    if (STAGES.includes(v.stage as Stage)) s.stage = v.stage as Stage;
    if (ENDINGS.includes(v.ending as Ending | null)) s.ending = v.ending as Ending | null;
    // A finished choice without an ending would leave the quest stuck: choose again.
    if (s.ending === null && ["finale", "wrapup", "done"].includes(s.stage)) s.stage = "choose";
    if (["deliver", "listen", "yard", "choose"].includes(s.stage)) s.ending = null;
    s.good = number(v.good, 0, -100, 100);
    const f = (v.factions ?? {}) as Record<string, unknown>;
    s.factions = { miners: number(f.miners, 0, -100, 100), company: number(f.company, 0, -100, 100) };
    s.credits = Math.floor(number(v.credits, s.credits, 0));
    s.renown = number(v.renown, 0, 0);
    s.scars = Math.floor(number(v.scars, 0, 0));
    if (Array.isArray(v.deeds)) s.deeds = v.deeds.filter((d): d is DeedId => d in DEEDS);
    if (Array.isArray(v.items)) s.items = new Set(v.items.filter((i): i is ItemId => i in ITEMS));
    // Saves from before there was a wardrobe: everything he owns is on.
    for (const id of Array.isArray(v.worn) ? v.worn : [...s.items]) if (id in ITEMS) s.wear(id as ItemId, true);
    if (typeof v.opinions === "object" && v.opinions !== null) for (const [who, n] of Object.entries(v.opinions)) s.opinions[who as PersonId] = number(n, 0, -10, 10);
    if (Array.isArray(v.gestured)) s.gestured = new Set(v.gestured.filter((g): g is string => typeof g === "string").slice(0, 100));
    s.heardParcel = v.heardParcel === true;
    return s;
  }
}
