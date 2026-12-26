// ─────────────────────────────────────────────────────────────────────────────
// WORK — the rules of earning money: jobs from the board, shifts, and shops you own.
// No graphics in here, so tests can play a whole career in a millisecond.
// ─────────────────────────────────────────────────────────────────────────────

import { SLEEP } from "../config/homeData";
import type { PlanetId } from "../config/storyData";
import {
  BOUNTIES, CARGO, KEEP_PAY, LIE_LUCK, PAYDAY, PRICE_LEVELS, PRICE_MORALS, REPEAT_PAY, SEAL_TIP, SHOP_IDS, SHOPS, TIRED,
  type BountyId, type CargoId, type PriceLevel, type ShopId,
} from "../config/workData";
import type { StoryState } from "./story";

export type Job =
  | { kind: "bounty"; id: BountyId }
  /** @property smooth decided when you take it: customs will believe you */
  | { kind: "cargo"; id: CargoId; checked: boolean; smooth: boolean; peeked: boolean };

type Counted = "bounty" | "cargo" | "kept" | "bar" | "mine";

export class Work {
  job: Job | null = null;
  shops: Partial<Record<ShopId, PriceLevel>> = {};
  /** How often each robot was beaten. */
  beaten: Partial<Record<BountyId, number>> = {};
  private counts: Partial<Record<Counted, number>> = {};
  /** Seconds since the last payday. */
  clock = 0;
  /** Shifts since the last payday. */
  shifts = 0;
  /** Good minus evil that came from prices so far. */
  private priceMorals = 0;

  constructor(private readonly s: StoryState) {}

  count(what: Counted): number {
    return this.counts[what] ?? 0;
  }

  private add(what: Counted): void {
    this.counts[what] = this.count(what) + 1;
  }

  // ── The board ─────────────────────────────────────────────────────────────

  /** The quest on this planet is over, so there's room for other work (and for buying things). */
  isOpen(planet: PlanetId): boolean {
    return planet === "overtime" ? this.s.stage === "done" : planet === "casino" ? this.s.trip === "done" : planet === "painted" ? false : this.s.final === "done";
  }

  get canShip(): boolean {
    return this.s.stage === "done" && !["none", "mail", "fly"].includes(this.s.trip);
  }

  bounties(planet: PlanetId): BountyId[] {
    return this.isOpen(planet) ? (Object.keys(BOUNTIES) as BountyId[]).filter((id) => BOUNTIES[id].planet === planet) : [];
  }

  /** One honest box, taking turns, and one that isn't. */
  cargo(planet: PlanetId): CargoId[] {
    if (!this.canShip) return [];
    const here = (Object.keys(CARGO) as CargoId[]).filter((id) => CARGO[id].from === planet);
    const plain = here.filter((id) => !this.isSneaky(id));
    if (plain.length === 0) return []; // nobody ships anything from Head Office but memos
    return [plain[(this.count("cargo") + this.count("kept")) % plain.length], ...here.filter((id) => this.isSneaky(id))];
  }

  isSneaky(id: CargoId): boolean {
    return "sneaky" in CARGO[id];
  }

  bountyPay(id: BountyId): number {
    return Math.round(BOUNTIES[id].pay * (this.beaten[id] ? REPEAT_PAY : 1) * this.s.love.jobFactor);
  }

  cargoPay(id: CargoId): number {
    return Math.round(CARGO[id].pay * this.s.love.jobFactor);
  }

  /** @param luck 0..1 */
  take(kind: Job["kind"], id: string, luck: number): boolean {
    if (this.job) return false;
    if (kind === "bounty" && this.bounties(this.s.planet).includes(id as BountyId)) this.job = { kind, id: id as BountyId };
    else if (kind === "cargo" && this.cargo(this.s.planet).includes(id as CargoId)) this.job = { kind, id: id as CargoId, checked: false, smooth: luck < LIE_LUCK, peeked: false };
    return this.job !== null;
  }

  drop(): void {
    this.job = null;
  }

  /** The robot on the poster is scrap. @returns the pay */
  wonBounty(): number {
    if (this.job?.kind !== "bounty") return 0;
    const { id } = this.job;
    const pay = this.bountyPay(id);
    this.beaten[id] = (this.beaten[id] ?? 0) + 1;
    this.add("bounty");
    this.job = null;
    this.s.credits += pay;
    this.s.deed("bountyDone");
    return pay;
  }

  /** Something happened to the box. @returns credits earned */
  box(what: "delivered" | "kept" | "seized"): number {
    if (this.job?.kind !== "cargo") return 0;
    const pay = this.cargoPay(this.job.id) + (what === "delivered" && !this.job.peeked ? SEAL_TIP : 0);
    this.job = null;
    if (what === "seized") return 0;
    const earned = what === "kept" ? Math.round(pay * KEEP_PAY) : pay;
    this.s.credits += earned;
    this.add(what === "kept" ? "kept" : "cargo");
    this.s.deed(what === "kept" ? "keptCargo" : "deliveredCargo");
    return earned;
  }

  /** Buyers wait where the box was going, not where it came from. And customs comes first. */
  get canSell(): boolean {
    const { job, s } = this;
    return job?.kind === "cargo" && s.planet !== CARGO[job.id].from && s.planet !== "painted" && (job.checked || !this.isSneaky(job.id) || s.love.skipsCustoms);
  }

  /** Customs wants a word: you've landed with something you shouldn't have. */
  get customsWaits(): boolean {
    const { job, s } = this;
    return job?.kind === "cargo" && this.isSneaky(job.id) && !job.checked && !s.aboard && s.planet !== CARGO[job.id].from && s.planet !== "painted" && !s.love.skipsCustoms;
  }

  // ── Shifts ────────────────────────────────────────────────────────────────

  /** How much of the usual pay the next shift is worth. */
  get energy(): number {
    return Math.max(TIRED.least, TIRED.factor ** this.shifts);
  }

  /** @returns what you take home */
  workedShift(kind: "bar" | "mine", earned: number): number {
    const pay = Math.round(earned * this.energy);
    this.shifts++;
    this.add(kind);
    this.s.credits += pay;
    return pay;
  }

  // ── Shops ─────────────────────────────────────────────────────────────────

  owns(id: ShopId): boolean {
    return this.shops[id] !== undefined;
  }

  canBuy(id: ShopId): boolean {
    return !this.owns(id) && this.isOpen(SHOPS[id].planet);
  }

  buy(id: ShopId): boolean {
    if (!this.canBuy(id) || this.s.credits < SHOPS[id].price) return false;
    this.s.credits -= SHOPS[id].price;
    this.shops[id] = 1;
    return true;
  }

  setPrices(id: ShopId, level: PriceLevel): void {
    if (this.owns(id)) this.shops[id] = level;
  }

  rent(id: ShopId, level: PriceLevel = this.shops[id] ?? 1): number {
    return Math.round(SHOPS[id].rent * PRICE_LEVELS[level].rent * this.s.love.rentFactor);
  }

  /** Per payday, from everything you own. */
  get income(): number {
    return SHOP_IDS.reduce((sum, id) => sum + (this.owns(id) ? this.rent(id) : 0), 0);
  }

  /** Time passes. @returns what came in, on a payday with something to pay */
  /** Awake long enough to sleep. */
  get isTired(): boolean {
    return this.clock >= PAYDAY * SLEEP.tiredAfter;
  }

  /** Sleeps until the next payday. */
  sleep(): { rent: number; good: number } | null {
    return this.tick(Math.max(0, PAYDAY - this.clock));
  }

  tick(seconds: number): { rent: number; good: number } | null {
    this.clock += seconds;
    if (this.clock < PAYDAY) return null;
    this.clock -= PAYDAY;
    this.shifts = 0;
    this.s.love.newDay();
    const owned = SHOP_IDS.filter((id) => this.owns(id));
    if (owned.length === 0) return null;
    const rent = this.income;
    this.s.credits += rent;
    const mood = Math.sign(owned.reduce((sum, id) => sum + PRICE_LEVELS[this.shops[id] ?? 1].good, 0));
    const good = Math.abs(this.priceMorals + mood) <= PRICE_MORALS ? mood : 0;
    this.priceMorals += good;
    this.s.good = Math.min(100, Math.max(-100, this.s.good + good));
    return { rent, good };
  }

  // ── Saving ────────────────────────────────────────────────────────────────

  toJSON(): Record<string, unknown> {
    const { job, shops, beaten, counts, clock, shifts, priceMorals } = this;
    return { job, shops, beaten, counts, clock: Math.round(clock), shifts, priceMorals };
  }

  /** Anything missing or strange keeps its starting value. */
  load(saved: unknown): void {
    if (typeof saved !== "object" || saved === null) return;
    const v = saved as Record<string, unknown>;
    const number = (x: unknown, high: number, low = 0) => (typeof x === "number" && Number.isFinite(x) ? Math.min(high, Math.max(low, x)) : 0);
    const record = (x: unknown) => Object.entries((typeof x === "object" && x) || {});
    for (const [id, level] of record(v.shops)) if (id in SHOPS && [0, 1, 2].includes(level)) this.shops[id as ShopId] = level as PriceLevel;
    for (const [id, n] of record(v.beaten)) if (id in BOUNTIES) this.beaten[id as BountyId] = Math.floor(number(n, 999));
    for (const [id, n] of record(v.counts)) if (["bounty", "cargo", "kept", "bar", "mine"].includes(id)) this.counts[id as Counted] = Math.floor(number(n, 9999));
    this.clock = number(v.clock, PAYDAY - 1);
    this.shifts = Math.floor(number(v.shifts, 20));
    this.priceMorals = Math.round(number(v.priceMorals, PRICE_MORALS, -PRICE_MORALS));
    const j = (v.job ?? {}) as Record<string, unknown>;
    if (j.kind === "bounty" && (j.id as string) in BOUNTIES) this.job = { kind: "bounty", id: j.id as BountyId };
    if (j.kind === "cargo" && (j.id as string) in CARGO) this.job = { kind: "cargo", id: j.id as CargoId, checked: j.checked === true, smooth: j.smooth === true, peeked: j.peeked === true };
  }
}
