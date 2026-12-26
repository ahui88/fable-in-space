// ─────────────────────────────────────────────────────────────────────────────
// HOME DATA — what living on the ship does for you: Nan's pots, a night's sleep, the dummy.
//
// One meal at a time. It lasts until the next knockout, like Nan's stew always has.
// ─────────────────────────────────────────────────────────────────────────────

import type { Line } from "./storyData";

export type MealId = "stew" | "chili" | "tea";
export type HomeEvent = "ate" | "ate chili" | "ate tea";
export const MEAL_IDS: MealId[] = ["stew", "chili", "tea"];

export const MEALS: Record<MealId, { name: string; effect: string; joke: string }> = {
  stew: { name: "Nan's stew", effect: "+20 health", joke: "It's been going for six years. She calls it a relationship." },
  chili: { name: "Load-bearing chili", effect: "Blade hits 10% harder", joke: "The spoon is still in there. Nobody has gone back for it." },
  tea: { name: "Tea, strong", effect: "Gravity Well back 25% sooner", joke: "It has a skin, and opinions." },
};
export const MEAL = { health: 20, blade: 1.1, well: 0.75 };

export const SLEEP = {
  /** After this share of a day you're tired enough to sleep until the next payday. */
  tiredAfter: 0.5,
  /** Well rested: this much more experience in the next fight. */
  xp: 1.25,
};

/** The dummy counts along. This many seconds without a hit, and he tells you how it went: after a few hits, or one big one. */
export const PRACTICE = { pause: 1.8, minHits: 3, bigHit: 25 };

const taste = (id: MealId, event: HomeEvent, words: string) => ({ text: `${words} (${MEALS[id].effect})`, to: null, event, if: (s: { meal: MealId | null }) => s.meal !== id });

export const POT_LINES: Record<string, Line> = {
  stove: { who: "you", text: "Three pots and a note: ONE EACH. I COUNT. It's signed with a ladle.", choices: [
    taste("stew", "ate", "The stew."),
    taste("chili", "ate chili", "The chili. How bad can it be?"),
    taste("tea", "ate tea", "Just tea."),
    { text: "I'm not that hungry.", to: null },
  ] },
};
