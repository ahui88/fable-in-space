// RATING DATA — the customer rating that floats over the hero's head once people have an opinion of him.
// Only in the lifelike version (src/real/rating.ts).

export const RATING = {
  /** Meters above the head joint, and how wide the whole thing is. */
  above: 0.39,
  wide: 0.62,
  /** Seconds before the next review appears. */
  turn: 14,
  /** In a fight and while aiming it mustn't be in the way. */
  inFight: 0.22,
  colors: { good: "#ff9d1c", evil: "#ff4526" },
} as const;

/** What customers write. The better or worse you get, the further down the list. */
export const REVIEWS = {
  good: ["Arrived. On the right planet!", "He knocked. Nobody knocks.", "Carried it up the stairs. There were no stairs.", "Would be saved again.", "No complaints. We checked."],
  evil: ["Arrived. Mostly.", "He kept the string.", "He read my postcard. Out loud.", "Took the parcel. And the door.", "I'm rating this from under the bed."],
} as const;

/**
 * Three stars is "we haven't noticed him", and shows nothing at all.
 * @param good and evil: 0..1, at most one of them above 0
 * @returns 1..5, in halves
 */
export function starsFor(good: number, evil: number): number {
  return Math.round((3 + 2 * good - 2 * evil) * 2) / 2;
}
/** The reviews he has earned so far. */
export function reviewsFor(good: number, evil: number): readonly string[] {
  const list = good > 0 ? REVIEWS.good : REVIEWS.evil;
  return list.slice(0, Math.max(1, Math.round(Math.max(good, evil) * list.length)));
}
