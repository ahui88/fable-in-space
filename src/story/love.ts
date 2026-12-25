// ─────────────────────────────────────────────────────────────────────────────
// LOVE — the rules between you and the four people you can court. No graphics in here.
//
// It's a small state machine: strangers → dating → married → over (and round again).
// One number per person, 0 to 100, says how fond they are of you. What you do raises or
// lowers it, and the state only moves on when you ask, or when it hits zero in a marriage.
// ─────────────────────────────────────────────────────────────────────────────

import { GIFT_IDS, GIFTS, isGift, isSuitor, LOVE, reactionTo, SUITOR_IDS, SUITORS, type GiftId, type SuitorId } from "../config/loveData";
import type { PersonId } from "../config/storyData";
import { clamp } from "../core/math";
import type { StoryState } from "./story";

type State = "none" | "dating" | "married" | "over";
interface Bond {
  state: State;
  /** 0..100 */
  hearts: number;
  chats: number;
  dates: number;
  /** The day you last talked, gave something, went out. -1: never. */
  chatDay: number;
  giftDay: number;
  dateDay: number;
  given: GiftId[];
}
const stranger = (): Bond => ({ state: "none", hearts: 0, chats: 0, dates: 0, chatDay: -1, giftDay: -1, dateDay: -1, given: [] });

/** What the world should hear about. */
export type LoveNews = "date" | "home" | "engaged" | "married" | "split" | "left" | "jealous" | "minded" | "upset";

export class Love {
  bonds: Record<SuitorId, Bond> = { nessa: stranger(), vesper: stranger(), doc: stranger(), ferris: stranger() };
  /** Presents in your pocket. */
  gifts: Partial<Record<GiftId, number>> = {};
  /** Paydays so far. Everyone has time for you once a day. */
  day = 0;
  onNews: (what: LoveNews, who: SuitorId, credits: number) => void = () => {};

  constructor(private readonly s: StoryState) {}

  // ── How things stand ──────────────────────────────────────────────────────

  /** People have time for this once the trouble on their planet is over. */
  isOpen(who: SuitorId): boolean {
    return this.s.work.isOpen(SUITORS[who].planet);
  }

  get spouse(): SuitorId | null {
    return SUITOR_IDS.find((id) => this.isMarried(id)) ?? null;
  }

  isMarried(who: SuitorId): boolean {
    return this.bonds[who].state === "married";
  }

  get dating(): SuitorId[] {
    return SUITOR_IDS.filter((id) => this.bonds[id].state === "dating");
  }

  /** Which hello you get: stranger, friend, dating, married, upset, over. */
  mood(who: SuitorId): 0 | 1 | 2 | 3 | 4 | 5 {
    const { state, hearts } = this.bonds[who];
    if (state === "over") return 5;
    if (state === "married") return hearts < LOVE.upsetAt ? 4 : 3;
    if (state === "dating") return 2;
    return hearts >= LOVE.dateAt ? 1 : 0;
  }

  canChat(who: SuitorId): boolean {
    return this.isOpen(who) && this.bonds[who].chatDay !== this.day;
  }

  nextChat(who: SuitorId): number {
    // One of hers is about you being unconscious, which has to have happened.
    return this.bonds[who].chats % (SUITORS[who].chats.length - (who === "doc" && this.s.scars === 0 ? 1 : 0));
  }

  canGive(who: SuitorId): boolean {
    return this.isOpen(who) && this.bonds[who].giftDay !== this.day && GIFT_IDS.some((g) => g !== "ring" && (this.gifts[g] ?? 0) > 0);
  }

  canDate(who: SuitorId): boolean {
    const b = this.bonds[who];
    return this.isOpen(who) && b.dateDay !== this.day && (this.spouse === who || (this.spouse === null && b.hearts >= LOVE.dateAt));
  }

  canPropose(who: SuitorId): boolean {
    const b = this.bonds[who];
    return this.spouse === null && b.state === "dating" && b.dates >= LOVE.datesNeeded && b.hearts >= LOVE.proposeAt && (this.gifts.ring ?? 0) > 0;
  }

  /** ♥♥♡♡♡ and what's next, for the top of a conversation. */
  note(who: SuitorId): string {
    return `${this.heartsOf(who)}  ${this.nextStep(who)}`;
  }

  fullHearts(who: SuitorId): number {
    return Math.min(5, Math.floor(this.bonds[who].hearts / 20 + 0.01));
  }

  heartsOf(who: SuitorId): string {
    const full = this.fullHearts(who);
    return "♥".repeat(full) + "♡".repeat(5 - full);
  }

  /** What would bring you closer. */
  nextStep(who: SuitorId): string {
    const b = this.bonds[who];
    if (b.state === "married") return b.hearts < LOVE.upsetAt ? "Married, and upset with you" : "Married";
    if (this.spouse) return "You're married to someone else";
    const busy = b.chatDay === this.day && (b.giftDay === this.day || !this.canGive(who)) && !this.canDate(who) && !this.canPropose(who);
    if (busy) return "Has more time after the next payday";
    if (b.hearts < LOVE.dateAt) return b.state === "over" ? "It's over. For now" : "Getting to know each other";
    if (b.state === "over") return "Would come to dinner, just this once";
    if (who === "doc" && this.s.scars === 0) return SUITORS.doc.wish;
    if (b.dates < LOVE.datesNeeded) return b.dates === 0 ? "Would come to dinner" : "Dating. Would come to dinner again";
    if (b.hearts < LOVE.proposeAt) return "Dating";
    return SUITORS[who].isRight(this.s) ? "Thinks about rings. Odette sells one" : SUITORS[who].wish;
  }

  // ── What you do ───────────────────────────────────────────────────────────

  buy(id: GiftId): boolean {
    if (this.s.credits < GIFTS[id].price) return false;
    this.s.credits -= GIFTS[id].price;
    this.gifts[id] = (this.gifts[id] ?? 0) + 1;
    return true;
  }

  /** From a conversation: "heart nessa give bell". */
  event(e: string): void {
    const [, who, what, detail] = e.split(" ");
    if (!isSuitor(who)) return;
    const b = this.bonds[who];
    if (what === "chat" && this.canChat(who)) {
      // After all four questions they start again, and it counts for less.
      this.feel(who, LOVE.chat[Number(detail)] * (b.chats < SUITORS[who].chats.length ? 1 : 0.5));
      b.chats++;
      b.chatDay = this.day;
    } else if (what === "answer") this.feel(who, LOVE.date[Number(detail)]);
    else if (what === "give" && isGift(detail) && detail !== "ring" && this.canGive(who) && (this.gifts[detail] ?? 0) > 0) {
      this.gifts[detail] = (this.gifts[detail] ?? 0) - 1;
      this.feel(who, LOVE.gift[reactionTo(who, detail)] * (b.given.includes(detail) ? LOVE.sameGift : 1));
      if (!b.given.includes(detail)) b.given.push(detail);
      b.giftDay = this.day;
      if (this.spouse && this.spouse !== who) this.jealous(this.spouse);
    } else if (what === "date" && this.canDate(who)) {
      this.onNews("date", who, 0);
    } else if (what === "home") {
      b.dateDay = this.day;
      if (b.dates >= SUITORS[who].dates.length) this.feel(who, LOVE.evening);
      b.dates++;
      if (b.state !== "married") b.state = "dating";
      this.onNews("home", who, 0);
      for (const other of this.dating) if (other !== who) this.jealous(other);
    } else if (what === "engaged" && this.canPropose(who)) this.onNews("engaged", who, 0);
    else if (what === "married" && this.canPropose(who)) {
      this.gifts.ring = (this.gifts.ring ?? 1) - 1;
      b.state = "married";
      b.hearts = 100;
      for (const other of this.dating) Object.assign(this.bonds[other], { state: "over", hearts: 0 });
      this.s.deed("married");
      this.onNews("married", who, 0);
    } else if (what === "split" && b.state === "married") this.end(who, "split");
  }

  /** The first line of an evening together. */
  dateLine(who: SuitorId): string {
    const { dates } = this.bonds[who];
    return dates < SUITORS[who].dates.length ? `${who} date${dates} 0` : `${who} evening`;
  }

  private feel(who: SuitorId, by: number): void {
    const b = this.bonds[who];
    const before = b.hearts;
    b.hearts = clamp(b.hearts + by, 0, 100);
    if (b.state !== "married") return;
    if (b.hearts <= 0) this.end(who, "left");
    else if (before >= LOVE.upsetAt && b.hearts < LOVE.upsetAt) this.onNews("upset", who, 0);
  }

  private end(who: SuitorId, how: "split" | "left"): void {
    const cost = Math.min(LOVE.half, Math.floor(this.s.credits / 2));
    this.s.credits -= cost;
    // They remember the good evenings. One more has to be earned.
    Object.assign(this.bonds[who], { state: "over", hearts: 0, dates: LOVE.datesNeeded - 1 });
    this.onNews(how, who, cost);
  }

  private jealous(who: SuitorId): void {
    this.onNews("jealous", who, 0);
    this.feel(who, LOVE.jealous);
  }

  // ── What they hear about ──────────────────────────────────────────────────

  /** You did something, and word gets around. */
  heard(good: number): void {
    for (const who of SUITOR_IDS) {
      const b = this.bonds[who];
      if ((b.state !== "dating" && b.state !== "married") || !SUITORS[who].minds(good)) continue;
      this.onNews("minded", who, 0);
      this.feel(who, LOVE.heard);
    }
  }

  /** A threat, or a blade, in someone's direction. */
  hurt(who: PersonId): void {
    if (isSuitor(who)) this.feel(who, LOVE.hurt);
  }

  newDay(): void {
    this.day++;
    const who = this.spouse;
    if (!who) return;
    const b = this.bonds[who];
    if (b.hearts > LOVE.fade.never) b.hearts = Math.max(LOVE.fade.never, b.hearts + LOVE.fade.perDay);
  }

  // ── What a marriage brings ────────────────────────────────────────────────

  get rentFactor(): number {
    return this.isMarried("nessa") ? 1.2 : 1;
  }

  get jobFactor(): number {
    return this.isMarried("vesper") ? 1.35 : 1;
  }

  get health(): number {
    return this.isMarried("doc") ? 30 : 0;
  }

  get skipsCustoms(): boolean {
    return this.isMarried("ferris");
  }

  // ── Saving ────────────────────────────────────────────────────────────────

  toJSON(): Record<string, unknown> {
    const { bonds, gifts, day } = this;
    return { bonds, gifts, day };
  }

  /** Anything missing or strange keeps its starting value. */
  load(saved: unknown): void {
    if (typeof saved !== "object" || saved === null) return;
    const v = saved as Record<string, Record<string, unknown>>;
    const whole = (x: unknown, low: number, high: number) => (typeof x === "number" && Number.isFinite(x) ? Math.floor(clamp(x, low, high)) : low);
    this.day = whole(v.day, 0, 1e6);
    if (typeof v.gifts === "object" && v.gifts) for (const [id, n] of Object.entries(v.gifts)) if (isGift(id)) this.gifts[id] = whole(n, 0, 99);
    for (const [id, x] of Object.entries((typeof v.bonds === "object" && v.bonds) || {})) {
      if (!isSuitor(id) || typeof x !== "object" || x === null) continue;
      const o = x as Record<string, unknown>;
      let state = (["dating", "married", "over"] as State[]).find((n) => n === o.state) ?? "none";
      if (state === "married" && this.spouse) state = "over"; // one at a time
      this.bonds[id] = {
        state, hearts: whole(o.hearts, 0, 100), chats: whole(o.chats, 0, 9999), dates: whole(o.dates, 0, 9999),
        chatDay: whole(o.chatDay, -1, this.day), giftDay: whole(o.giftDay, -1, this.day), dateDay: whole(o.dateDay, -1, this.day),
        given: Array.isArray(o.given) ? [...new Set(o.given.filter(isGift))] : [],
      };
    }
  }
}
