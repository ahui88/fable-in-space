import { describe, expect, it } from "vitest";
import { AMBIENCE, FLOORS } from "../config/ambienceData";
import sheet from "../config/effectSheet.json";
import { MOODS, SCORES } from "../config/musicData";
import { SOUND_NAMES } from "./sounds";

const files = Object.keys(import.meta.glob("../assets/{music,sounds}/*.mp3", { query: "?url" })).map((f) => f.replace("../assets/", ""));
const has = (f: string) => files.includes(f);
const cuts = sheet as unknown as Record<string, [number, number][]>;

describe("recordings", () => {
  it("has every layer and solo of every score", () => {
    for (const [id, s] of Object.entries(SCORES)) for (const l of [...s.layers, ...s.solos.filter(Boolean)]) expect(has(`music/${id}-${l}.mp3`), `${id}-${l}`).toBe(true);
  });
  it("has no recording that nobody plays", () => {
    const used = new Set(Object.entries(SCORES).flatMap(([id, s]) => [...s.layers, ...s.solos].map((l) => `${id}-${l}.mp3`)));
    for (const f of files.filter((x) => x.startsWith("music/")).map((x) => x.slice(6))) expect(used.has(f) || /^sting-(won|boss|down)\.mp3$/.test(f), f).toBe(true);
  });
  it("only turns layers up and down that exist", () => {
    for (const m of Object.values(MOODS)) for (const l of Object.keys(m.levels)) expect(SCORES[m.score].layers).toContain(l);
  });
  it("rounds are whole bars, so that layers and beats stay together", () => {
    for (const s of Object.values(SCORES)) expect(Math.abs(s.round / s.beat / 4 - Math.round(s.round / s.beat / 4))).toBeLessThan(0.001);
  });
  it("has a cut for every effect, and they don't overlap", () => {
    for (const n of SOUND_NAMES) expect(cuts[n]?.length, n).toBeGreaterThan(0);
    const all = Object.values(cuts).flat().sort((a, b) => a[0] - b[0]);
    all.slice(1).forEach((c, i) => expect(c[0]).toBeGreaterThanOrEqual(all[i][0] + all[i][1] + 0.1));
  });
  it("has the air and the floor of every place", () => {
    for (const id of Object.keys(AMBIENCE)) expect(has(`sounds/place-${id}.mp3`), id).toBe(true);
    for (const f of Object.values(FLOORS)) expect(cuts[f]).toBeDefined();
  });
});
