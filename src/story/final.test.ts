import { describe, expect, it } from "vitest";
import { CHAIR_FIGHTS, epilogue, FINAL_STAGES, OFFICE_PEOPLE, VERDICT_CARDS, VERDICTS, type Verdict } from "../config/officeData";
import { deskLine, LINES, openingLine, PEOPLE, VARIANTS, type Ending, type PersonId } from "../config/storyData";
import { HOUSE_ENDINGS } from "../config/casinoData";
import { SUITOR_IDS } from "../config/loveData";
import { Conversation } from "./conversation";
import { StoryState } from "./story";

const free = (ending: Ending = "miners") => Object.assign(new StoryState(), { stage: "done", ending, trip: "wrapup", house: "open", planet: "casino", credits: 500 }) as StoryState;
const reload = (s: StoryState) => StoryState.from(JSON.parse(JSON.stringify(s)));
/** Talks to the end. Picks the answer that contains these words when it's there, otherwise the first. */
function talk(s: StoryState, line: string | null, pick = ""): void {
  const c = new Conversation(line as string, s);
  for (let i = 0; i < 40 && c.line; i++) {
    if (c.choices.length === 0) c.next();
    else c.choose(Math.max(0, pick ? c.choices.findIndex((x) => x.text.includes(pick)) : 0));
  }
  expect(c.line).toBeNull();
}
const WORDS: Record<Verdict, string> = { close: "Lunch is over", chair: "Sit down", loop: "Please confirm", nan: "Nan?" };
function playThrough(s: StoryState, v: Verdict): void {
  s.event("houseDone");
  expect(s.final).toBe("mail");
  s.aboard = true;
  talk(s, openingLine("nan", s));
  expect(s.final).toBe("fly");
  s.fly("office");
  s.aboard = false;
  talk(s, openingLine("wren", s));
  talk(s, openingLine("barnaby", s));
  expect(s.final).toBe("review");
  s.wonReview();
  talk(s, deskLine(s));
  expect(s.final).toBe("choose");
  talk(s, deskLine(s), WORDS[v]);
  expect([s.final, s.verdict]).toEqual(["finale", v]);
  s.wonReview();
  talk(s, openingLine("hollis", s));
  expect(s.final).toBe("done");
}

describe("the last chapter", () => {
  it("can be played to every end, and every end has words, fights and a title", () => {
    for (const v of VERDICTS) {
      const s = free();
      s.crew.add("lou").add("tilly");
      playThrough(s, v);
      expect([s.title, CHAIR_FIGHTS[v].length, deskLine(s)]).toEqual([VERDICT_CARDS[v].title, 2, `company after ${v}`]);
      expect(LINES).toHaveProperty([`company after ${v}`]);
      for (const p of Object.values(OFFICE_PEOPLE)) expect((p.after as Record<string, string[]>)[v].length).toBeGreaterThan(1);
      expect(reload(s).verdict).toBe(v);
    }
  });
  it("Nan only comes if someone minds the ship", () => {
    const s = free();
    Object.assign(s, { trip: "done", final: "choose" });
    const asks = () => new Conversation("company choice", s).choices.some((c) => c.text.includes("Nan"));
    expect(asks()).toBe(false);
    s.crew.add("lou");
    expect(asks()).toBe(false);
    s.love.bonds.ferris.state = "married";
    expect(asks()).toBe(true);
  });
  it("the smiling ends with the company, but not with a new boss", () => {
    for (const v of VERDICTS) {
      const s = free("company");
      s.crew.add("vesper").add("pip");
      playThrough(s, v);
      expect(s.isFreed, v).toBe(v === "close" || v === "nan");
      expect(openingLine("dot", s)).toBe(s.isFreed ? "dot after freed" : "dot after company");
    }
    for (const who of ["dot", "tilly", "marl", "bo", "pip", "doc", "gus", "nessa"] as const) expect(PEOPLE[who].after.freed?.length, who).toBe(2);
  });
  it("everyone at Head Office always has something to say", () => {
    for (const final of FINAL_STAGES) for (const verdict of VERDICTS) {
      const s = free();
      Object.assign(s, { trip: "done", final, verdict: ["finale", "wrapup", "done"].includes(final) ? verdict : null });
      for (const who of [...Object.keys(OFFICE_PEOPLE), "nan"] as PersonId[]) {
        const key = openingLine(who, s);
        if (key !== null) expect(key in LINES || key in VARIANTS, `${who} ${final}: ${key}`).toBe(true);
      }
      const desk = deskLine(s);
      if (desk) expect(LINES).toHaveProperty([desk]);
    }
  });
  it("the epilogue only talks about what happened, and always has something to say", () => {
    for (const ending of ["miners", "company", "both"] as Ending[]) for (const house of HOUSE_ENDINGS) for (const verdict of VERDICTS) for (const spouse of [null, ...SUITOR_IDS]) {
      const s = free(ending);
      Object.assign(s, { trip: "done", final: "done", house, verdict });
      if (spouse) s.love.bonds[spouse].state = "married";
      const pages = epilogue(s);
      expect(pages.length).toBe(spouse ? 6 : 5);
      for (const [title, text] of pages) {
        expect(`${title}${text}`).not.toContain("undefined");
        expect(text.length).toBeLessThan(260);
      }
    }
  });
  it("old and strange saves find the letter, or go back to the decision", () => {
    const done = { stage: "done", ending: "both", trip: "done", house: "swindle" };
    expect(StoryState.from(done).final).toBe("mail");
    expect(StoryState.from({ ...done, final: "wrapup" }).final).toBe("choose");
    expect(StoryState.from({ ...done, final: "nonsense", verdict: 7 }).final).toBe("mail");
    expect(StoryState.from({ ...done, planet: "office" }).planet).toBe("overtime");
    expect(StoryState.from({ ...done, final: "memos", planet: "office" }).planet).toBe("office");
    expect(StoryState.from({ stage: "yard", final: "done", verdict: "nan" }).final).toBe("none");
  });
});

describe("the way there", () => {
  it("is blocked until the blockade is beaten", () => {
    const s = free();
    Object.assign(s, { trip: "done", final: "fly" });
    expect([s.fleet.meet(0.99, "office"), s.fleet.meet(0.99, "office")]).toEqual(["blockade", "blockade"]);
    s.fleet.won("blockade");
    s.fleet.hasMet = true;
    expect(s.fleet.meet(0.99, "office")).toBeNull();
    expect(reload(s).fleet.hasBroken).toBe(true);
  });
});
