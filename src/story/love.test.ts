import { describe, expect, it } from "vitest";
import { FAME_AT, STATUE_AT, STATUES, statueOn } from "../config/fameData";
import { GIFT_IDS, GIFTS, LOVE, reactionTo, SUITOR_IDS, SUITORS, type SuitorId } from "../config/loveData";
import { LINES, openingLine, VARIANTS } from "../config/storyData";
import { BOUNTIES, CARGO, PAYDAY, SHOPS } from "../config/workData";
import { Conversation } from "./conversation";
import type { LoveNews } from "./love";
import { StoryState } from "./story";

function free(): StoryState {
  const s = new StoryState();
  Object.assign(s, { stage: "done", ending: "miners", trip: "done", house: "open", credits: 5000, scars: 1 });
  s.work.buy("bar");
  return s;
}
const reload = (s: StoryState) => StoryState.from(JSON.parse(JSON.stringify(s)));
const nextDay = (s: StoryState) => s.work.tick(PAYDAY);
/** Talks to the end, always giving the best (0) or worst (2) answer to a question. */
function play(s: StoryState, first: string, quality: 0 | 2, ...picks: string[]): string[] {
  const c = new Conversation(first, s);
  const heard: string[] = [];
  for (let i = 0; i < 60 && c.line; i++) {
    heard.push(c.line.text);
    if (c.choices.length === 0) c.next();
    else {
      const want = picks[0] ? c.choices.findIndex((x) => x.text.includes(picks[0])) : -1;
      if (want >= 0) picks.shift();
      const answer = c.choices.findIndex((x) => new RegExp(`(chat|answer) ${quality}$`).test(x.event ?? ""));
      c.choose(want >= 0 ? want : answer >= 0 ? answer : c.choices.length - 1);
    }
  }
  expect(c.line).toBeNull();
  return heard;
}
/** Courts someone the way a patient player would. @returns days it took to get to yes */
function court(s: StoryState, who: SuitorId, quality: 0 | 2 = 0, days = 20): number {
  s.love.gifts.ring = 1;
  for (let day = 1; day <= days; day++) {
    play(s, `${who} heart`, quality, "Ask me");
    s.love.gifts[SUITORS[who].loves] = 1;
    if (quality === 0 && s.love.canGive(who)) play(s, `${who} heart`, quality, "brought you", GIFTS[SUITORS[who].loves].name);
    if (s.love.canDate(who)) play(s, s.love.dateLine(who), quality);
    if (s.love.canPropose(who)) return day;
    nextDay(s);
  }
  return Infinity;
}

describe("courting", () => {
  it("nobody has time for romance before the quest on their planet is over", () => {
    const s = new StoryState();
    for (const who of SUITOR_IDS) expect([s.love.isOpen(who), s.love.canChat(who)]).toEqual([false, false]);
    s.stage = "done";
    expect(SUITOR_IDS.filter((id) => s.love.isOpen(id))).toEqual(["nessa", "doc"]);
  });
  it("takes everyone a few days, and only if you listen", () => {
    for (const who of SUITOR_IDS) {
      const days = court(free(), who);
      expect(days, who).toBeGreaterThanOrEqual(3);
      expect(days, who).toBeLessThanOrEqual(5);
      expect(court(free(), who, 2), who).toBe(Infinity);
    }
  });
  it("one talk, one present and one evening a day", () => {
    const s = free();
    play(s, "nessa heart", 0, "Ask me");
    expect([s.love.bonds.nessa.hearts, s.love.canChat("nessa"), s.love.canChat("doc")]).toEqual([LOVE.chat[0], false, true]);
    nextDay(s);
    expect(s.love.canChat("nessa")).toBe(true);
  });
  it("the best answer isn't always in the same place", () => {
    const places = Object.values(LINES).filter((l) => l.choices?.some((c) => /(chat|answer) 0$/.test(c.event ?? ""))).map((l) => l.choices?.findIndex((c) => / 0$/.test(c.event ?? "")));
    expect(places.length).toBe(40);
    // Nor is it simply the longest one.
    const longest = Object.values(LINES).filter((l) => l.choices?.some((c) => /(chat|answer) 0$/.test(c.event ?? ""))).filter((l) => [...(l.choices ?? [])].sort((a, b) => b.text.length - a.text.length)[0].event?.endsWith(" 0"));
    expect(longest.length).toBeLessThan(18);
    for (const n of [0, 1, 2]) expect(places.filter((p) => p === n).length).toBeGreaterThan(8);
  });
  it("presents: what they love, what they hate, and the same again counts half", () => {
    const s = free();
    expect(s.love.buy("bell")).toBe(true);
    s.credits = 0;
    expect(s.love.buy("bell")).toBe(false);
    play(s, "nessa heart", 0, "brought you", GIFTS.bell.name);
    expect([s.love.bonds.nessa.hearts, s.love.gifts.bell, s.love.canGive("nessa")]).toEqual([LOVE.gift.loved, 0, false]);
    nextDay(s);
    s.love.gifts.bell = 1;
    play(s, "nessa heart", 0, "brought you", GIFTS.bell.name);
    expect(s.love.bonds.nessa.hearts).toBe(LOVE.gift.loved * 1.5);
    for (const who of SUITOR_IDS) for (const g of GIFT_IDS) expect(LINES).toHaveProperty([`${who} gift ${reactionTo(who, g)}`]);
    // What someone loves is sold on the other planet, or right there. Everything has a price and a seller.
    for (const g of GIFT_IDS) expect(LINES[`${GIFTS[g].shop} presents`].choices?.some((c) => c.gift === g)).toBe(true);
  });
  it("two at once is noticed", () => {
    const s = free();
    court(s, "nessa");
    const before = s.love.bonds.nessa.hearts;
    const news: LoveNews[] = [];
    s.love.onNews = (what) => news.push(what);
    s.love.bonds.doc.hearts = 40;
    play(s, s.love.dateLine("doc"), 0);
    expect(s.love.bonds.nessa.hearts).toBe(before + LOVE.jealous);
    expect(news).toContain("jealous");
  });
});

describe("marriage", () => {
  const wed = (who: SuitorId, s = free()) => {
    if (who === "nessa" && !s.work.owns("bar")) s.work.buy("bar");
    court(s, who);
    play(s, `${who} heart`, 0, "marry me");
    play(s, `${who} wedding`, 0, "I do.");
    return s;
  };
  it("everyone wants something first, and says so", () => {
    const wrong: Record<SuitorId, (s: StoryState) => void> = { nessa: (s) => (s.work.shops = {}), vesper: (s) => (s.good = 60), doc: (s) => (s.scars = 0), ferris: (s) => (s.good = -60) };
    for (const who of SUITOR_IDS) {
      const s = free();
      court(s, who);
      wrong[who](s);
      expect(play(s, `${who} heart`, 0, "marry me")).toContain(SUITORS[who].notYet);
      expect(s.love.nextStep(who)).toBe(SUITORS[who].wish);
      expect(s.love.spouse).toBeNull();
    }
  });
  it("Dr. Maybe wants to have met your insides before dinner", () => {
    const s = free();
    s.scars = 0;
    s.love.bonds.doc.hearts = 90;
    expect(play(s, "doc heart", 0, "dinner")).toContain(SUITORS.doc.notYet);
    for (let i = 0; i < 6; i++) expect(SUITORS.doc.chats[(s.love.bonds.doc.chats = i, s.love.nextChat("doc"))].ask).not.toContain("unconscious");
    s.scars = 1;
    expect(play(s, "doc heart", 0, "dinner")).toContain("Somebody should warn Nan.");
  });
  it("is within reach after the worst and the best of both quests", () => {
    // Everything that can still be made up for: cargo, honesty, tips, generous prices. And the other way round, by selling cargo.
    const s = free();
    s.good = -85 + 5 + 8 + 4 + 25;
    expect(SUITORS.ferris.isRight(s)).toBe(true);
  });
  it("nobody asks to move in with their own husband", () => {
    const s = wed("vesper");
    s.house = "partner";
    expect(openingLine("vesper", s)).toBe("vesper heart");
  });
  it("needs a ring, and only happens once", () => {
    const s = free();
    court(s, "doc");
    s.love.gifts.ring = 0;
    expect(s.love.canPropose("doc")).toBe(false);
    const t = wed("ferris");
    expect([t.love.spouse, t.love.gifts.ring, t.deeds.includes("married")]).toEqual(["ferris", 0, true]);
    t.love.gifts.ring = 1;
    t.love.bonds.nessa = { ...t.love.bonds.ferris, state: "dating" };
    expect([t.love.canPropose("nessa"), t.love.canDate("nessa")]).toEqual([false, false]);
    expect(reload(t).love.spouse).toBe("ferris");
  });
  it("everyone brings something", () => {
    const [rent, pay, health] = [free().work.rent("bar"), free().work.bountyPay("gary"), free().extraHealth];
    expect(wed("nessa").work.rent("bar")).toBe(Math.round(SHOPS.bar.rent * 1.2));
    expect(rent).toBe(SHOPS.bar.rent);
    const v = wed("vesper");
    expect([v.work.bountyPay("gary"), pay, v.work.cargoPay("soup")]).toEqual([Math.round(BOUNTIES.gary.pay * 1.35), BOUNTIES.gary.pay, Math.round(CARGO.soup.pay * 1.35)]);
    expect(wed("doc").extraHealth).toBe(health + 30);
    const f = wed("ferris");
    f.planet = "overtime";
    f.work.take("cargo", "forms", 0.99);
    f.planet = "casino";
    expect([f.work.customsWaits, f.work.canSell]).toEqual([false, true]);
  });
  it("survives neglect, but not cruelty", () => {
    const s = wed("ferris");
    for (let i = 0; i < 200; i++) nextDay(s);
    expect([s.love.bonds.ferris.hearts, s.love.mood("ferris")]).toEqual([LOVE.fade.never, 3]);
    const news: string[] = [];
    s.love.onNews = (what) => news.push(what);
    s.credits = 5000;
    for (let i = 0; i < 6; i++) s.deed("keptCargo");
    expect(news.slice(0, 2)).toEqual(["minded", "upset"]);
    expect(news).toContain("left");
    expect([s.love.spouse, s.credits, s.love.mood("ferris")]).toEqual([null, 5000 - LOVE.half, 5]);
    // And it isn't forever.
    s.good = 0;
    expect(court(s, "ferris")).toBeLessThan(8);
  });
  it("can be ended politely, for half", () => {
    const s = wed("vesper");
    s.credits = 100;
    play(s, "vesper heart", 0, "isn't working", "over");
    expect([s.love.spouse, s.credits]).toEqual([null, 50]);
  });
  it("whoever you marry has a hello at home and at work", () => {
    for (const who of SUITOR_IDS) for (const aboard of [true, false]) {
      const s = wed(who);
      s.aboard = aboard;
      const key = openingLine(who, s) as string;
      expect(key in VARIANTS || key in LINES, `${who} ${key}`).toBe(true);
    }
  });
});

describe("love in old, broken and strange saves", () => {
  it("never breaks the game", () => {
    for (const love of [undefined, null, 5, { bonds: 3 }, { bonds: { nessa: null, doc: { state: "married", hearts: 1e9, given: 4, chatDay: 99 }, ferris: { state: "married" }, bob: {} }, gifts: { ring: -4, sword: 9 }, day: "x" }]) {
      const s = StoryState.from({ stage: "done", ending: "both", love });
      expect(SUITOR_IDS.filter((id) => s.love.isMarried(id)).length).toBeLessThanOrEqual(1);
      for (const id of SUITOR_IDS) expect(s.love.note(id)).toMatch(/^[♥♡]{5} /);
      expect(s.love.bonds.doc.hearts).toBeLessThanOrEqual(100);
    }
  });
});

describe("fame", () => {
  it("a finished quest earns a statue, and there is one for every ending", () => {
    const s = new StoryState();
    expect(statueOn("overtime", s)).toBeNull();
    for (const id of ["clearedYard", "gaveToMiners", "finaleMiners"] as const) s.deed(id);
    expect(s.renown).toBeGreaterThanOrEqual(STATUE_AT);
    Object.assign(s, { stage: "done", ending: "miners" });
    expect([statueOn("overtime", s), statueOn("casino", s)]).toEqual(["miners", null]);
    for (const id of Object.keys(STATUES)) expect(LINES).toHaveProperty([`statue ${id}`]);
    expect([...FAME_AT].sort((a, b) => a - b)).toEqual(FAME_AT);
  });
  it("a drawn moustache stays until it's polished off", () => {
    const s = free();
    play(s, "statue miners", 0, "moustache");
    expect(reload(s).scribbled.has("overtime")).toBe(true);
    play(s, "statue miners", 0, "polish");
    expect(s.scribbled.size).toBe(0);
  });
});
