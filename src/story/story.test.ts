import { describe, expect, it } from "vitest";
import { Upgrades } from "../combat/upgrades";
import { XpPools } from "../combat/xp";
import { LINES, OBJECTIVES, openingLine, PEOPLE, type PersonId, type Stage } from "../config/storyData";
import { Conversation } from "./conversation";
import { readSave, SAVE_VERSION } from "./save";
import { StoryState } from "./story";

/** Talk to someone, always giving the answer whose text contains the next word. */
function talk(s: StoryState, who: PersonId, ...answers: string[]): string[] {
  const c = new Conversation(openingLine(who, s) as string, s);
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
      for (const to of [line.to, ...(line.choices ?? []).map((c) => c.to)]) if (to) expect(LINES, `${key} -> ${to}`).toHaveProperty([to]);
      // Without money or items there must still be a way out.
      if (line.choices) expect(line.choices.some((c) => !c.if || c.if(new StoryState())), key).toBe(true);
      expect(line.choices?.length ?? 0, key).toBeLessThanOrEqual(5);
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
