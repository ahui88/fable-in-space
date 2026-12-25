// ─────────────────────────────────────────────────────────────────────────────
// FAME DATA — what the galaxy puts up in your honor, whether you like it or not.
// Renown comes from deeds (storyData.ts). Here is what it leads to.
// ─────────────────────────────────────────────────────────────────────────────

import type { StoryState } from "../story/story";
import type { HouseEnding } from "./casinoData";
import type { Move } from "../people/crowd";
import type { Ending, Line, PlanetId } from "./storyData";

/** Renown at which the billboards change. */
export const FAME_AT = [40, 120, 190];
/** Renown from which a planet puts up a statue, once your business there is done. */
export const STATUE_AT = 80;
export const FAME_NEWS = [
  { title: "People are talking", text: "There's a billboard about you. It isn't a compliment yet." },
  { title: "You're getting famous", text: "The billboards have been changed. They've spelled 'courier' right." },
  { title: "You're a household name", text: "Your face is selling things now. Nobody asked you." },
];

/** What a statue shows: a pose, frozen at a moment of a move. */
export const STATUES: Record<Ending | HouseEnding, { move: Move; at: number; text: string }> = {
  miners: { move: "FoldArms", at: 1.2, text: "It's me, in leftover rock. The plaque says 'DELIVERED, EVENTUALLY'. They've given me better posture than I've got." },
  both: { move: "Zombie", at: 0.9, text: "It's me, doing something rude with my arms. The plaque says 'STILL OWES US A BATTERY'. They PAID a sculptor for that." },
  company: { move: "Dance", at: 0.7, text: "It's me, dancing. The plaque says 'SMILE BACK'. Everyone who walks past does." },
  open: { move: "Talk", at: 1.1, text: "It's me, showing people the way out. The plaque says 'HE HELD THE DOOR'. Somebody has left flowers. Real ones." },
  partner: { move: "FoldArms", at: 1.2, text: "It's me, arms folded. The plaque says 'TEN PERCENT OF THIS IS HIS'. Somebody has left a shoe. Thrown, I think." },
  swindle: { move: "Phone", at: 1, text: "It's me, looking clever. The plaque says 'PLEASE TAKE A NUMBER'. There's a ticket on the ground. It's the House's. It came to look." },
};

export const FAME_LINES: Record<string, Line> = {
  ...Object.fromEntries(Object.entries(STATUES).map(([id, { text }]): [string, Line] => [`statue ${id}`, { who: "you", text, choices: [
    { text: "Give it a polish.", to: "statue polished", event: "polish" },
    { text: "Draw a moustache on it.", to: "statue drawn", event: "moustache", if: (s: StoryState) => !s.scribbled.has(s.planet), tone: "funny" },
    { text: "Walk away, modestly.", to: null },
  ] }])),
  "statue freed": { who: "you", text: "It's me, dancing. The plaque says 'SMILE BACK'. Somebody has scratched out 'SMILE'. And 'BACK'. And my face, a bit.", choices: [{ text: "Fair.", to: null }] },
  "statue polished": { who: "you", text: "There. I can see my face in my face.", to: null },
  "statue drawn": { who: "you", text: "Better. And nobody saw me. It's only the most looked-at thing in town.", to: null },
};

/** Which statue stands on this planet. Null: none yet. */
export function statueOn(planet: PlanetId, s: StoryState): Ending | HouseEnding | null {
  if (s.renown < STATUE_AT || !s.work.isOpen(planet)) return null;
  return planet === "overtime" ? s.ending : planet === "casino" ? s.house : null;
}
