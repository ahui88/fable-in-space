// ─────────────────────────────────────────────────────────────────────────────
// STORY STATE — everything the galaxy knows about you: stage of the quest, morals,
// what each side thinks, money, scars. Plain data plus the rules that change it.
//
// Everything you do that matters goes through deed(). One place turns an act into
// good or evil, reputation, money and renown, so those can never disagree.
// ─────────────────────────────────────────────────────────────────────────────

import { Arsenal } from "../combat/arsenal";
import { gunOf, type GunId } from "../config/gunData";
import { DEEDS, FRIEND_PRICE, ITEMS, PLANET_IDS, type Deed, type DeedId, type Ending, type Faction, type ItemId, type PersonId, type Stage, type PlanetId, type StoryEvent } from "../config/storyData";
import { HOUSE_CARDS, HOUSE_ENDINGS, SLOT_PRICE, SLOT_RESULTS, TRIP_STAGES, type HouseEnding, type TripStage } from "../config/casinoData";
import { FINAL_STAGES, VERDICT_CARDS, VERDICTS, type FinalStage, type Verdict } from "../config/officeData";
import { DIGS, isCrewId, type CrewId } from "../config/crewData";
import { MEAL, MEAL_IDS, type MealId } from "../config/homeData";
import { OWNER_PRICE, SHOP_IDS, SHOPS, STANDING, type ShopId } from "../config/workData";
import { clamp } from "../core/math";
import { blankArt, canPaint, nextSpot, PAINTS, readArt, type Art, type ArtEnding, type PaintSpot } from "../config/paintData";
import { Fleet } from "./fleet";
import { Love } from "./love";
import { Work } from "./work";

const STAGES: Stage[] = ["deliver", "listen", "yard", "choose", "finale", "wrapup", "done"];
const ENDINGS: (Ending | null)[] = [null, "miners", "company", "both"];
/** Dr. Maybe's bill, and the most she can find in your pockets. */
export const CLINIC_BILL = { credits: 25, share: 0.5 };
/** What Tilly finds in the cargo bay on every flight. */
export const CARGO_FINDS = 25;
/** Lou's advice: this share of losing pulls returns your stake. Any more, and the player would win in the long run. */
const LOU_LUCK = 0.12;

export class StoryState {
  name = "Courier";
  stage: Stage = "deliver";
  ending: Ending | null = null;
  /** -100 evil .. 100 good */
  good = 0;
  factions: Record<Faction, number> = { miners: 0, company: 0, guests: 0 };
  credits = 20;
  renown = 0;
  /** Times knocked out. Each leaves a mark. */
  scars = 0;
  /** What was clearly done, in order. */
  deeds: DeedId[] = [];
  items = new Set<ItemId>();
  /** His blasters. */
  readonly guns = new Arsenal();
  onGun: (id: GunId) => void = () => {};
  /** What he has on. */
  worn = new Set<ItemId>();
  opinions: Partial<Record<PersonId, number>> = {};
  /** "person gesture": each kind changes someone's opinion once. */
  gestured = new Set<string>();
  /** The parcel has explained what it does. */
  heardParcel = false;

  /** The second quest: The House Always Wins. */
  trip: TripStage = "none";
  house: HouseEnding | null = null;
  /** The House has introduced itself. */
  heardHouse = false;
  /** The last chapter: Performance Review. */
  final: FinalStage = "none";
  verdict: Verdict | null = null;
  /** Which planet the ship is at, and whether he's inside it. */
  planet: PlanetId = "overtime";
  aboard = false;
  /** Who has moved in. */
  crew = new Set<CrewId>();
  /** What Nan has fed you. It lasts until the next knockout. */
  meal: MealId | null = null;
  /** Slept well: more experience in the next fight. */
  rested = false;
  /** Holes the dog has already dug: "planet number". */
  dug = new Set<string>();
  /** Has been outside since the last flight. Circling in orbit fills no cargo bay. */
  hasLanded = true;
  /** Jobs, shifts and shops. */
  readonly work: Work = new Work(this);
  /** Who likes you, and how much. */
  readonly love: Love = new Love(this);
  /** The ship, in a fight. */
  readonly fleet: Fleet = new Fleet(this);
  /** Planets where your statue has a moustache. */
  scribbled = new Set<PlanetId>();
  /** The planet that is a painting: what you've put in it. */
  art: Art = blankArt();
  /** How old he looks. Worked out from the upgrades, not saved. */
  years = 22;

  /** Told after every change that the player should hear about. */
  onPaint: (spot: PaintSpot) => void = () => {};
  onMeal: (meal: MealId) => void = () => {};
  onDeed: (deed: Deed) => void = () => {};
  onStage: (stage: Stage) => void = () => {};
  onTrip: (stage: TripStage) => void = () => {};
  onFinal: (stage: FinalStage) => void = () => {};
  onJoin: (who: CrewId) => void = () => {};
  /** Something about work: a shift to start, a box gone, a shop bought. */
  onWork: (what: StoryEvent, credits: number) => void = () => {};
  /** What you decided about whoever is out there. */
  onSky: (what: "fight" | "pay") => void = () => {};

  deed(id: DeedId): void {
    const known: Deed = DEEDS[id];
    // Small kindnesses and rudeness count a few times. After that, only the money changes hands.
    const isOld = known.counts !== undefined && this.deeds.filter((x) => x === id).length >= known.counts;
    const d: Deed = isOld ? { title: known.title, credits: known.credits } : known;
    this.good = clamp(this.good + (d.good ?? 0), -100, 100);
    this.factions.miners = clamp(this.factions.miners + (d.miners ?? 0), -100, 100);
    this.factions.company = clamp(this.factions.company + (d.company ?? 0), -100, 100);
    this.factions.guests = clamp(this.factions.guests + (d.guests ?? 0), -100, 100);
    this.credits = Math.max(0, this.credits + (d.credits ?? 0));
    this.renown += d.renown ?? 0;
    this.deeds.push(id);
    if (this.deeds.length > 200) this.deeds.shift();
    this.onDeed(d);
    if (d.good) this.love.heard(d.good);
  }

  /** Something happened in a conversation. Out-of-order events change nothing. */
  event(e: StoryEvent): void {
    if (e === "metPip" && this.stage === "deliver") this.goTo("listen");
    else if (e === "metDot" && this.stage === "listen") this.goTo("yard");
    else if (e === "wrappedUp" && this.stage === "wrapup") {
      this.goTo("done");
      if (this.trip === "none") this.travelTo("mail");
    } else if (e === "gotMail" && this.trip === "mail") this.travelTo(this.planet === "casino" ? "host" : "fly");
    else if (e === "metVesper" && this.trip === "host") this.travelTo("guest");
    else if (e === "metLou" && this.trip === "guest") this.travelTo("pit");
    else if (e === "houseDone" && this.trip === "wrapup") this.travelTo("done");
    else if (this.trip === "choose" && (e === "choseOpen" || e === "chosePartner" || e === "choseSwindle")) {
      this.house = e === "choseOpen" ? "open" : e === "chosePartner" ? "partner" : "swindle";
      this.travelTo("finale");
    } else if (e === "ate" || e === "ate chili" || e === "ate tea") {
      this.meal = e === "ate" ? "stew" : e === "ate chili" ? "chili" : "tea";
      this.onMeal(this.meal);
    }
    else if (e === "barShift") this.onWork(e, 0);
    else if (e === "delivered" || e === "kept" || e === "seized") {
      if (this.work.job?.kind === "cargo") this.onWork(e, this.work.box(e));
    } else if (e.startsWith("own ")) {
      const id = e.slice(4) as ShopId;
      if (this.work.buy(id)) this.onWork(e, -SHOPS[id].price);
    }
    else if (e.startsWith("join ")) this.join(e.slice(5));
    else if (e.startsWith("heart ")) this.love.event(e);
    else if (e === "sky fight" || e === "sky pay") this.onSky(e === "sky fight" ? "fight" : "pay");
    else if (e === "metIda") this.art.met = true;
    else if (e === "idaSaw") this.art.fresh = null;
    else if (e.startsWith("paint ")) this.paint(e.split(" ") as [string, PaintSpot, string]);
    else if (e.startsWith("art ") && nextSpot(this.art) === null && !this.art.end) this.art.end = e.slice(4) as ArtEnding;
    else if (e === "gotReview" && this.final === "mail") this.reviewTo("fly");
    else if (e === "metWren" && this.final === "lobby") this.reviewTo("memos");
    else if (e === "metBarnaby" && this.final === "memos") this.reviewTo("review");
    else if (e === "heardCompany" && this.final === "desk") this.reviewTo("choose");
    else if (e === "reviewDone" && this.final === "wrapup") this.reviewTo("done");
    else if (e.startsWith("verdict ") && this.final === "choose") {
      this.verdict = e.slice(8) as Verdict;
      this.reviewTo("finale");
    }
    else if (e === "moustache") this.scribbled.add(this.planet);
    else if (e === "polish") this.scribbled.delete(this.planet);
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

  /** The bouncers in the Pit are beaten. */
  wonRound(): void {
    if (this.trip === "pit") {
      this.deed("clearedPit");
      this.travelTo("choose");
    } else if (this.trip === "finale" && this.house) {
      this.deed(this.house === "open" ? "finaleOpen" : this.house === "partner" ? "finalePartner" : "finaleSwindle");
      this.travelTo("wrapup");
    }
  }

  /** The boardroom is quiet. */
  wonReview(): void {
    if (this.final === "review") {
      this.deed("passedReview");
      this.reviewTo("desk");
    } else if (this.final === "finale") {
      this.deed("beatTheChair");
      this.reviewTo("wrapup");
    }
  }

  /** The company has stopped making people smile. */
  get isFreed(): boolean {
    return this.ending === "company" && (this.final === "wrapup" || this.final === "done") && (this.verdict === "close" || this.verdict === "nan");
  }

  private paint([, spot, what]: [string, PaintSpot, string]): void {
    if (this.art[spot] !== null || !(PAINTS[spot] as readonly string[]).includes(what)) return;
    (this.art as unknown as Record<PaintSpot, string>)[spot] = what;
    this.art.fresh = spot;
    this.onPaint(spot);
  }

  private join(who: string): void {
    if (!isCrewId(who) || this.crew.has(who)) return;
    this.crew.add(who);
    this.onJoin(who);
  }

  /** The ship arrives somewhere else. @returns credits found in the cargo bay */
  fly(to: PlanetId): number {
    if (to === this.planet) return 0;
    this.planet = to;
    if (to === "painted" && this.art.end === "open") this.art.coats++; // she never could leave it alone
    if (to === "casino" && this.trip === "fly") this.travelTo("host");
    if (to === "office" && this.final === "fly") this.reviewTo("lobby");
    const found = this.crew.has("tilly") && this.hasLanded ? CARGO_FINDS : 0;
    this.hasLanded = false;
    this.credits += found;
    return found;
  }

  /** One pull of a slot machine. Null: not enough money. @param roll 0..1, luck @param again 0..1, more luck */
  playSlots(roll: number, again: number): (typeof SLOT_RESULTS)[number] | null {
    if (this.credits < SLOT_PRICE) return null;
    this.credits -= SLOT_PRICE;
    let left = roll;
    let result: (typeof SLOT_RESULTS)[number] = SLOT_RESULTS[0];
    for (const r of SLOT_RESULTS) {
      result = r;
      if ((left -= r.chance) < 0) break;
    }
    if (result.credits === 0 && this.crew.has("lou") && again < LOU_LUCK) result = SLOT_RESULTS[1];
    this.credits += result.credits;
    return result;
  }

  /** The dog found something. Each spot once. */
  dig(spot: string): (typeof DIGS)[number] | null {
    if (this.dug.has(spot)) return null;
    const find = DIGS[this.dug.size % DIGS.length];
    this.dug.add(spot);
    this.credits += find.credits;
    return find;
  }

  /** @returns what the clinic charged */
  knockedOut(): number {
    this.scars++;
    this.meal = null;
    this.rested = false;
    if (this.crew.has("pip")) return 0;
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
    const friend = this.opinion(ITEMS[id].shop) >= FRIEND_PRICE.opinion ? FRIEND_PRICE.factor : 1;
    if (SHOP_IDS.some((s) => SHOPS[s].keeper === ITEMS[id].shop && this.work.owns(s))) return Math.round(ITEMS[id].price * OWNER_PRICE);
    return Math.round(ITEMS[id].price * friend * this.standing(ITEMS[id].shop) * (this.crew.has("vesper") ? 0.9 : 1));
  }

  /** Shopkeepers listen to what their side says about you. */
  standing(shop: "nessa" | "odette"): number {
    const view = shop === "nessa" ? this.factions.miners : this.factions.guests;
    return view >= STANDING.liked ? STANDING.discount : view <= STANDING.hated ? STANDING.extra : 1;
  }

  buy(id: ItemId): boolean {
    if (this.items.has(id) || this.credits < this.price(id)) return false;
    this.credits -= this.price(id);
    this.items.add(id);
    const { slot, gun } = ITEMS[id];
    if (slot) this.wear(id, true);
    if (gun) this.gainGun(gun);
    return true;
  }

  /** What the workbench asks for a blaster. Null: it isn't built there, or he has it. */
  gunPrice(id: GunId): number | null {
    const { from } = gunOf(id);
    return from.by === "bench" && !this.guns.has(id) ? from.price : null;
  }

  buildGun(id: GunId): boolean {
    const price = this.gunPrice(id);
    if (price === null || this.credits < price) return false;
    this.credits -= price;
    this.gainGun(id);
    return true;
  }

  /** Blasters he has just earned with bounties. They're his from now on. */
  collectGuns(): void {
    for (const id of this.guns.due(this.work.beaten)) this.gainGun(id);
  }

  private gainGun(id: GunId): void {
    if (this.guns.add(id)) this.onGun(id);
  }

  /** Put something on or take it off. Two hats don't fit on one head. */
  wear(id: ItemId, on: boolean): void {
    const { slot } = ITEMS[id];
    if (!slot || !this.items.has(id)) return;
    for (const other of [...this.worn]) if (ITEMS[other].slot === slot) this.worn.delete(other);
    if (on) this.worn.add(id);
  }

  /** Full of stew. */
  get fed(): boolean {
    return this.meal === "stew";
  }

  get extraHealth(): number {
    return (this.items.has("warranty") ? 25 : 0) + (this.items.has("lunch") ? 15 : 0) + (this.fed ? MEAL.health : 0) + this.love.health;
  }

  /** What people call you. */
  get title(): string {
    if (this.renown < 10) return "Nobody";
    if (this.stage !== "done") return "Somebody";
    if (this.final === "done" && this.verdict) return VERDICT_CARDS[this.verdict].title;
    if (this.trip === "done" && this.house) return HOUSE_CARDS[this.house].title;
    return this.ending === "miners" ? "Friend of the Working Person" : this.ending === "company" ? "Employee of the Month" : "Freelance Consultant";
  }

  private goTo(stage: Stage): void {
    this.stage = stage;
    this.onStage(stage);
  }

  private travelTo(trip: TripStage): void {
    this.trip = trip;
    this.onTrip(trip);
    if (trip === "done" && this.final === "none") this.reviewTo("mail");
  }

  private reviewTo(stage: FinalStage): void {
    this.final = stage;
    this.onFinal(stage);
  }

  toJSON(): Record<string, unknown> {
    const { name, stage, ending, good, factions, credits, renown, scars, deeds, items, worn, opinions, gestured, heardParcel, trip, house, heardHouse, planet, aboard, crew, meal, rested, dug, hasLanded, work, love, fleet, scribbled, final, verdict, art, guns } = this;
    return { name, stage, ending, good, factions, credits, renown, scars, deeds, items: [...items], worn: [...worn], opinions, gestured: [...gestured], heardParcel, trip, house, heardHouse, planet, aboard, crew: [...crew], meal, rested, dug: [...dug], hasLanded, work, love, fleet, scribbled: [...scribbled], final, verdict, art, guns };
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
    s.factions = { miners: number(f.miners, 0, -100, 100), company: number(f.company, 0, -100, 100), guests: number(f.guests, 0, -100, 100) };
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
    // The second quest. Saves from before it simply start it when the first one is done.
    if (TRIP_STAGES.includes(v.trip as TripStage)) s.trip = v.trip as TripStage;
    if (HOUSE_ENDINGS.includes(v.house as HouseEnding)) s.house = v.house as HouseEnding;
    if (s.stage !== "done") s.trip = "none";
    else if (s.trip === "none") s.trip = "mail";
    const isDecided = ["finale", "wrapup", "done"].includes(s.trip);
    if (isDecided && !s.house) s.trip = "choose";
    if (!isDecided) s.house = null;
    s.heardHouse = v.heardHouse === true;
    // The last chapter. Saves from before it find the letter waiting.
    if (FINAL_STAGES.includes(v.final as FinalStage)) s.final = v.final as FinalStage;
    if (VERDICTS.includes(v.verdict as Verdict)) s.verdict = v.verdict as Verdict;
    if (s.trip !== "done") s.final = "none";
    else if (s.final === "none") s.final = "mail";
    const isJudged = ["finale", "wrapup", "done"].includes(s.final);
    if (isJudged && !s.verdict) s.final = "choose";
    if (!isJudged) s.verdict = null;
    s.art = readArt(v.art);
    if (v.planet === "painted" && canPaint(s)) s.planet = v.planet;
    if (v.planet === "casino" || (v.planet === "office" && !["none", "mail", "fly"].includes(s.final))) s.planet = v.planet;
    s.aboard = v.aboard === true;
    if (Array.isArray(v.crew)) s.crew = new Set(v.crew.filter(isCrewId));
    // Saves from before there was a menu only know "fed".
    s.meal = MEAL_IDS.find((m) => m === v.meal) ?? (v.fed === true ? "stew" : null);
    s.rested = v.rested === true;
    s.hasLanded = v.hasLanded !== false;
    s.work.load(v.work);
    s.love.load(v.love);
    s.fleet.load(v.fleet);
    s.guns.load(v.guns);
    for (const id of s.items) if (ITEMS[id].gun && !s.guns.has(ITEMS[id].gun)) s.guns.add(ITEMS[id].gun);
    if (Array.isArray(v.scribbled)) s.scribbled = new Set(v.scribbled.filter((p): p is PlanetId => PLANET_IDS.includes(p as PlanetId)));
    if (Array.isArray(v.dug)) s.dug = new Set(v.dug.filter((d): d is string => typeof d === "string").slice(0, 50));
    return s;
  }
}
