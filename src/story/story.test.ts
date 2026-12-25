import { describe, expect, it } from "vitest";
import { Upgrades } from "../combat/upgrades";
import { XpPools } from "../combat/xp";
import { HOUSE_ENDINGS, SLOT_PRICE, SLOT_RESULTS, TRIP_STAGES } from "../config/casinoData";
import { houseLine, LINES, OBJECTIVES, openingLine, PEOPLE, VARIANTS, type PersonId, type Stage } from "../config/storyData";
import { Conversation } from "./conversation";
import { readSave, SAVE_VERSION } from "./save";
import { StoryState } from "./story";

/** Talk to someone, always giving the answer whose text contains the next word. */
function talk(s: StoryState, who: PersonId, ...answers: string[]): string[] {
  return hear(s, openingLine(who, s) as string, ...answers);
}

function hear(s: StoryState, first: string, ...answers: string[]): string[] {
  const c = new Conversation(first, s);
  const heard: string[] = [];
  for (let i = 0; c.line && i < 50; i++) {
    heard.push(c.line.text);
    if (c.choices.length === 0) c.next();
    else {
      const want = answers.shift();
      c.choose(want === undefined ? 0 : c.choices.findIndex((x) => x.text.includes(want)));
    }
  }
  expect(c.line).toBeNull();
  return heard;
}

function upTo(stage: Stage): StoryState {
  const s = new StoryState();
  if (stage === "deliver") return s;
  talk(s, "pip");
  if (stage === "listen") return s;
  talk(s, "dot");
  if (stage === "yard") return s;
  s.wonFight();
  return s;
}

describe("the quest", () => {
  it.each([
    ["dot", "Take it", "miners", 1],
    ["pip", "Hand over", "company", -1],
    ["pip", "Sell him", "both", -1],
    ["dot", "Sell her", "both", -1],
  ] as const)("can be finished: %s, %s", (who, answer, ending, morals) => {
    const s = upTo("choose");
    expect(s.stage).toBe("choose");
    talk(s, who, answer);
    expect([s.stage, s.ending]).toEqual(["finale", ending]);
    s.wonFight();
    expect(s.stage).toBe("wrapup");
    talk(s, ending === "company" ? "pip" : "dot");
    expect(s.stage).toBe("done");
    expect(Math.sign(s.good - 3)).toBe(morals); // 3 for listening to Dot
    expect(s.title).not.toBe("Somebody");
  });

  it("the choice changes what both sides think", () => {
    const good = upTo("choose");
    talk(good, "dot", "Take it");
    const evil = upTo("choose");
    talk(evil, "pip", "Hand over");
    expect(good.factions.miners).toBeGreaterThan(40);
    expect(good.factions.company).toBeLessThan(-40);
    expect(evil.factions.miners).toBeLessThan(-40);
    expect(evil.credits).toBe(good.credits + 500);
  });

  it("thinking it over changes nothing", () => {
    const s = upTo("choose");
    const before = JSON.stringify(s);
    talk(s, "pip", "think");
    talk(s, "dot", "think");
    expect(JSON.stringify(s)).toBe(before);
  });

  it("can't be done out of order", () => {
    const s = new StoryState();
    s.event("choseCompany");
    s.event("wrappedUp");
    s.wonFight();
    expect([s.stage, s.ending]).toEqual(["deliver", null]);
  });
});

describe("the script", () => {
  it("every line leads somewhere, and nobody is stuck", () => {
    for (const [key, line] of Object.entries(LINES)) {
      for (const to of [line.to, ...(line.choices ?? []).map((c) => c.to)]) if (to && !(to in VARIANTS)) expect(LINES, `${key} -> ${to}`).toHaveProperty([to]);
      // Without money or items there must still be a way out.
      if (line.choices) expect(line.choices.some((c) => !c.if || c.if(new StoryState())), key).toBe(true);
      for (const s of [new StoryState(), secondQuest(), tycoon()]) expect((line.choices ?? []).filter((c) => !c.if || c.if(s)).length, key).toBeLessThanOrEqual(5);
      expect(line.text.length, key).toBeLessThan(330);
    }
  });

  it("everyone has an opening line for every moment, or only a bark", () => {
    for (const stage of Object.keys(OBJECTIVES) as Stage[]) {
      for (const ending of [null, "miners", "company", "both"] as const) {
        const s = new StoryState();
        s.stage = stage;
        s.ending = ["finale", "wrapup", "done"].includes(stage) ? (ending ?? "miners") : null;
        for (const who of Object.keys(PEOPLE) as PersonId[]) {
          const key = openingLine(who, s);
          if (key !== null) expect(LINES, `${who} ${stage} ${ending}`).toHaveProperty([key]);
        }
      }
    }
  });
});

/** The first quest done, one way or the other. */
function secondQuest(first: "Take it" | "Hand over" = "Take it"): StoryState {
  const s = upTo("choose");
  talk(s, first === "Take it" ? "dot" : "pip", first);
  s.wonFight();
  talk(s, first === "Take it" ? "dot" : "pip");
  return s;
}

function upToHouse(): StoryState {
  const s = secondQuest();
  s.aboard = true;
  talk(s, "nan", "bring her home");
  s.fly("casino");
  s.aboard = false;
  talk(s, "vesper", "aunt Lou");
  talk(s, "lou", "Nan wants");
  s.wonRound();
  return s;
}

/** Everything done, everything bought. */
function tycoon(): StoryState {
  const s = secondQuest();
  Object.assign(s, { trip: "done", house: "open", credits: 9999 });
  for (const id of ["bar", "clinic", "store", "gifts"] as const) s.work.buy(id);
  s.credits = 9999;
  return s;
}

describe("the second quest", () => {
  it("starts with mail, once the first one is done", () => {
    expect(new StoryState().trip).toBe("none");
    const s = secondQuest();
    expect([s.stage, s.trip]).toEqual(["done", "mail"]);
    s.aboard = true;
    expect(openingLine("nan", s)).toBe("nan mail");
    talk(s, "nan");
    expect(s.trip).toBe("fly");
    s.fly("casino");
    expect([s.trip, s.planet]).toEqual(["host", "casino"]);
  });

  it.each([
    ["lou", "Open the doors", "open", "lou"],
    ["vesper", "Where do I sign", "partner", "vesper"],
    ["house", "First one to check out", "swindle", "house"],
  ] as const)("can be finished with %s: %s", (who, answer, house, last) => {
    const s = upToHouse();
    expect(s.trip).toBe("choose");
    const line = who === "house" ? houseLine(s) : openingLine(who, s);
    hear(s, line as string, answer);
    expect([s.trip, s.house]).toEqual(["finale", house]);
    s.wonRound();
    expect(s.trip).toBe("wrapup");
    hear(s, (last === "house" ? houseLine(s) : openingLine(last, s)) as string);
    expect(s.trip).toBe("done");
    expect(["Opener of Doors", "Valued Partner", "Winner, Technically"]).toContain(s.title);
  });

  it("the choice is good, evil or neither", () => {
    const morals = (["lou", "vesper"] as const).map((who) => {
      const s = upToHouse();
      const before = s.good;
      talk(s, who, who === "lou" ? "Open" : "sign");
      return s.good - before;
    });
    expect(morals).toEqual([40, -40]);
  });

  it("every stage has something to say, or only a bark", () => {
    for (const trip of TRIP_STAGES) for (const house of HOUSE_ENDINGS) for (const ending of ["miners", "company", "both"] as const) for (const aboard of [true, false]) {
      const s = new StoryState();
      Object.assign(s, { stage: "done", ending, trip, aboard, house: ["finale", "wrapup", "done"].includes(trip) ? house : null });
      for (const who of Object.keys(PEOPLE) as PersonId[]) {
        if (aboard && !["nan", "tilly", "pip", "lou", "vesper"].includes(who)) continue;
        const key = openingLine(who, s);
        if (key !== null && !(key in VARIANTS)) expect(LINES, `${who} ${trip} ${house} ${aboard}`).toHaveProperty([key]);
      }
      const key = houseLine(s);
      if (key !== null) expect(LINES).toHaveProperty([key]);
    }
  });

  it("Nan notices what became of you", () => {
    const s = new StoryState();
    const looks = VARIANTS["nan looks"];
    expect(looks(s)).toBe("nan looks plain");
    s.years = 60;
    expect(looks(s)).toBe("nan looks old");
    s.good = -50;
    expect(looks(s)).toBe("nan looks evil");
  });
});

describe("the crew", () => {
  it("moves in when asked, does something useful, and stays after a reload", () => {
    const s = secondQuest();
    expect(openingLine("tilly", s)).toBe("tilly join");
    talk(s, "tilly", "Not this time");
    expect(s.crew.size).toBe(0);
    talk(s, "tilly", "Get your things");
    expect([...s.crew]).toEqual(["tilly"]);
    const money = s.credits;
    expect(s.fly("overtime")).toBe(0); // already there
    s.fly("casino");
    expect(s.credits).toBe(money + 25);
    s.fly("overtime"); // without getting out: nothing
    s.fly("casino");
    expect(s.credits).toBe(money + 25);
    expect([...StoryState.from(JSON.parse(JSON.stringify(s))).crew]).toEqual(["tilly"]);
  });
  it("who can come depends on what you did", () => {
    const good = secondQuest();
    const evil = secondQuest("Hand over");
    expect([openingLine("tilly", good), openingLine("pip", good)]).toEqual(["tilly join", "pip after miners"]);
    expect([openingLine("tilly", evil), openingLine("pip", evil)]).toEqual([null, "pip join"]);
  });
  it("Pip disputes bills, Vesper lowers prices, Nan feeds you", () => {
    const s = new StoryState();
    s.credits = 500;
    const price = s.price("tuxedo");
    s.crew.add("vesper");
    expect(s.price("tuxedo")).toBeLessThan(price);
    s.event("ate");
    expect(s.extraHealth).toBe(20);
    s.crew.add("pip");
    expect(s.knockedOut()).toBe(0);
    expect(s.extraHealth).toBe(0);
  });
  it("the dog digs up every spot once", () => {
    const s = new StoryState();
    expect(s.dig("overtime 0")?.credits).toBeGreaterThan(0);
    expect(s.dig("overtime 0")).toBeNull();
  });
});

describe("the slot machines", () => {
  const pays = (lou: boolean) => {
    const s = new StoryState();
    if (lou) s.crew.add("lou");
    let back = 0;
    const n = 100;
    for (let i = 0; i < n; i++) for (let k = 0; k < 10; k++) {
      s.credits = 100;
      s.playSlots((i + 0.5) / n, (k + 0.5) / 10);
      back += s.credits - 95;
    }
    return back / (n * 10 * SLOT_PRICE);
  };
  it("take more than they give, and Aunt Lou tips the scale", () => {
    expect(SLOT_RESULTS.reduce((sum, r) => sum + r.chance, 0)).toBeCloseTo(1);
    expect(pays(false)).toBeGreaterThan(0.7);
    expect(pays(false)).toBeLessThan(1);
    expect(pays(true)).toBeGreaterThan(pays(false) + 0.04);
    expect(pays(true)).toBeLessThanOrEqual(1);
  });
  it("don't play on credit", () => {
    const s = new StoryState();
    s.credits = SLOT_PRICE - 1;
    expect(s.playSlots(0.99, 0)).toBeNull();
    expect(s.credits).toBe(SLOT_PRICE - 1);
  });
});

describe("old saves", () => {
  it("from before the ship: the second quest is waiting", () => {
    const s = JSON.parse(JSON.stringify(secondQuest()));
    for (const k of ["trip", "house", "heardHouse", "planet", "aboard", "crew", "fed", "dug", "hasLanded", "work"]) delete s[k];
    delete s.factions.guests;
    const back = StoryState.from(s);
    expect([back.trip, back.planet, back.aboard, back.crew.size, back.factions.guests]).toEqual(["mail", "overtime", false, 0, 0]);
  });
  it("a decision without an answer goes back to the decision", () => {
    const s = JSON.parse(JSON.stringify(upToHouse()));
    expect(StoryState.from({ ...s, trip: "finale", house: null }).trip).toBe("choose");
    expect(StoryState.from({ ...s, stage: "yard", trip: "pit" }).trip).toBe("none");
  });
});

describe("small deeds", () => {
  it("can't be repeated into sainthood", () => {
    const s = new StoryState();
    s.credits = 500;
    for (let i = 0; i < 20; i++) s.deed("tippedGus");
    expect([s.good, s.factions.miners, s.credits]).toEqual([4, 4, 300]);
    for (let i = 0; i < 30; i++) s.deed("scaredSomeone");
    expect(s.good).toBe(-1);
  });
  it("nobody talks about the strike once it's decided", () => {
    const s = upTo("choose");
    talk(s, "dot", "Take it");
    s.wonFight();
    expect([openingLine("tilly", s), openingLine("bo", s)]).toEqual([null, null]);
  });
});

describe("the wardrobe", () => {
  it("wears what you buy, one thing per place, and remembers it", () => {
    const s = new StoryState();
    s.credits = 999;
    for (const id of ["hardHat", "shades", "lunch"] as const) s.buy(id);
    expect([...s.worn]).toEqual(["hardHat", "shades"]);
    s.wear("hardHat", false);
    s.wear("tuxedo", true); // not his
    const back = StoryState.from(JSON.parse(JSON.stringify(s)));
    expect([...back.worn]).toEqual(["shades"]);
    const old = JSON.parse(JSON.stringify(s));
    delete old.worn;
    expect([...StoryState.from(old).worn].sort()).toEqual(["hardHat", "shades"]);
  });
});

describe("money", () => {
  it("the shop sells each thing once, and gives friends a discount", () => {
    const s = new StoryState();
    s.credits = 100;
    expect(s.price("hardHat")).toBe(30);
    s.changeOpinion("nessa", 3);
    expect(s.price("hardHat")).toBe(24);
    expect(s.buy("hardHat")).toBe(true);
    expect(s.buy("hardHat")).toBe(false);
    expect(s.buy("warranty")).toBe(false);
    expect(s.credits).toBe(76);
  });
  it("the clinic never takes everything", () => {
    const s = new StoryState();
    expect(s.knockedOut()).toBe(10); // half of 20
    s.credits = 500;
    expect(s.knockedOut()).toBe(25);
    expect(s.scars).toBe(2);
  });
});

describe("saves", () => {
  it("remember everything", () => {
    const s = upTo("choose");
    s.name = "Ada";
    s.credits = 90;
    s.buy("moustache");
    s.changeOpinion("gus", -2);
    s.knockedOut();
    talk(s, "dot", "Take it");
    const back = StoryState.from(JSON.parse(JSON.stringify(s)));
    expect(JSON.stringify(back)).toBe(JSON.stringify(s));
  });
  it("a strange or broken save never breaks the game", () => {
    for (const bad of [null, 5, "x", [], { stage: "dance", credits: NaN, good: 9e9, items: ["gun"], deeds: [3], factions: 7, opinions: { gus: "a" } }]) {
      const s = StoryState.from(bad);
      expect(s.stage).toBe("deliver");
      expect(s.credits).toBe(20);
      expect(s.good).toBeLessThanOrEqual(100);
    }
    expect(StoryState.from({ stage: "finale", ending: null }).stage).toBe("choose"); // or nobody could finish it
    expect(readSave(null)).toBeNull();
    expect(readSave({ version: SAVE_VERSION + 1 })).toBeNull();
    expect(readSave({ version: SAVE_VERSION, played: "long" })?.played).toBe(0);
  });
  it("XP and upgrades come back, with the right amount left", () => {
    const xp = new XpPools();
    const up = new Upgrades(xp);
    xp.earn("strength", 400);
    up.buy("longBlade");
    up.buy("airCombo");
    const xp2 = new XpPools();
    const up2 = new Upgrades(xp2);
    xp2.load(JSON.parse(JSON.stringify(xp)));
    up2.load(JSON.parse(JSON.stringify(up)).reverse()); // whatever the order
    expect(up2.toJSON().sort()).toEqual(up.toJSON().sort());
    expect(xp2.available("strength")).toBe(xp.available("strength"));
  });
});
