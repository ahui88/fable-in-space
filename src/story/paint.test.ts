import { describe, expect, it } from "vitest";
import { ART_ENDINGS, artNow, canPaint, PAINT_LINES, PAINT_SPOTS, paintLine, paintObjective, PAINTS, readArt, type PaintSpot } from "../config/paintData";
import { LINES } from "../config/storyData";
import { Conversation } from "./conversation";
import { StoryState } from "./story";

const ready = (): StoryState => {
  const s = new StoryState();
  s.stage = "done";
  s.ending = "miners";
  s.planet = "painted";
  return s;
};
/** Reads on, answering with these words where there's a choice. */
function talk(s: StoryState, line: string, ...answers: string[]): string[] {
  const c = new Conversation(line, s);
  const said: string[] = [];
  for (let i = 0; c.line && i < 20; i++) {
    said.push(c.name);
    if (c.choices.length === 0) c.next();
    else {
      const want = answers.shift() ?? "";
      const n = c.choices.findIndex((x) => x.text.includes(want));
      expect(n, `"${want}" in ${c.name}`).toBeGreaterThanOrEqual(0);
      c.choose(n);
    }
  }
  return said;
}

describe("Still Life", () => {
  it("opens after the first delivery", () => {
    const s = new StoryState();
    expect(canPaint(s)).toBe(false);
    s.stage = "done";
    expect(canPaint(s)).toBe(true);
  });

  it("can be painted in any order, once each, and Ida comments on all of it", () => {
    for (const order of [["sky", "lake", "sitter"], ["sitter", "sky", "lake"]] as PaintSpot[][]) {
      const s = ready();
      talk(s, paintLine("ida", s) as string, "PLANET");
      expect(s.art.met).toBe(true);
      for (const spot of order) {
        talk(s, `paint ${spot}`, spot === "sky" ? "storm" : spot === "lake" ? "bridge" : "dancing");
        expect(s.art.fresh).toBe(spot);
        const before = s.art[spot];
        s.event(`paint ${spot} ${PAINTS[spot][0]}`);
        expect(s.art[spot]).toBe(before);
        const said = talk(s, paintLine("ida", s) as string, "bit longer");
        expect(said[0]).toBe(`ida on ${before}`);
        expect(s.art.fresh).toBeNull();
      }
      expect(paintLine("ida", s)).toBe("ida choice");
    }
  });

  it("ends in three ways, each with its price", () => {
    for (const [answer, end, check] of [
      ["corner", "open", (s: StoryState) => s.good > 0 && s.credits === 20],
      ["Sell it", "sold", (s: StoryState) => s.good < 0 && s.credits === 920],
      ["sign it", "signed", (s: StoryState) => s.renown >= 45],
    ] as const) {
      const s = ready();
      Object.assign(s.art, { met: true, sky: "dawn", lake: "boat", sitter: "brave" });
      talk(s, "ida choice", answer);
      expect(s.art.end).toBe(end);
      expect(check(s), end).toBe(true);
      expect(paintObjective(s.art)).toBeNull();
      s.event("art sold");
      expect(s.art.end).toBe(end); // decided is decided
    }
  });

  it("never lets anyone sell an unfinished planet", () => {
    const s = ready();
    s.event("art sold");
    expect(s.art.end).toBeNull();
  });

  it("is different on every visit once it may stay unfinished", () => {
    const s = ready();
    Object.assign(s.art, { met: true, sky: "dawn", lake: "boat", sitter: "brave", end: "open" });
    const skies = new Set<unknown>();
    for (let i = 0; i < 3; i++) {
      s.planet = "overtime";
      s.fly("painted");
      skies.add(artNow(s.art).sky);
    }
    expect(skies.size).toBe(3);
  });

  it("is saved, and shrugs off broken saves", () => {
    const s = ready();
    Object.assign(s.art, { met: true, sky: "moons", lake: "swans" });
    const back = StoryState.from(JSON.parse(JSON.stringify(s)));
    expect(back.art).toEqual(s.art);
    expect(back.planet).toBe("painted");
    expect(readArt({ sky: "pizza", end: "sold", fresh: "lake", coats: "many" })).toEqual(readArt(null));
    const early = StoryState.from({ planet: "painted", stage: "deliver" });
    expect(early.planet).toBe("overtime");
  });

  it("has words for everything", () => {
    for (const spot of PAINT_SPOTS) {
      expect(LINES[`paint ${spot}`]).toBeDefined();
      for (const p of PAINTS[spot]) expect(LINES[`ida on ${p}`]).toBeDefined();
    }
    for (const e of ART_ENDINGS) for (const who of ["ida", "bertram"]) expect(LINES[`${who} after ${e}`]).toBeDefined();
    for (const [key, l] of Object.entries(PAINT_LINES)) for (const to of [l.to, ...(l.choices ?? []).map((c) => c.to)]) if (to && to !== "ida next") expect(LINES[to], `${key} -> ${to}`).toBeDefined();
  });
});
