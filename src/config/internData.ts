// ─────────────────────────────────────────────────────────────────────────────
// INTERN DATA — the second power, Delegation (issue #57): two interns made of
// light, who do whatever you do. Numbers and words.
// ─────────────────────────────────────────────────────────────────────────────

export const DELEGATION = {
  seconds: 6,
  /** Counted from the call. */
  cooldown: 18,
  /** What each of them does with your hits and shots. They're interns. */
  share: 0.4,
  /** Meters: where they walk along, next to you and a little behind. */
  beside: 1.6,
  behind: 0.5,
  /** While he aims the camera sits at his shoulder: wider, and a step ahead, so nobody is in the way. */
  aiming: { beside: 2.3, behind: -0.9 },
  /** In a swing they step up to a robot of their own, if there's one this close. */
  reach: 4.5,
  /** How far from a robot's side they stand while they hit it. */
  standOff: 0.95,
};

/** What it says above their heads. Two different ones each time. */
export const INTERN_TITLES = ["INTERN", "UNPAID INTERN", "TRAINEE", "THE NEPHEW", "WORK EXPERIENCE", "INTERN #404", "TEMP", "KEEN INTERN"];

/** When their time is up. */
export const INTERN_GOODBYES = ["CLOCKED OUT", "BACK TO SCHOOL", "FOUND A REAL JOB", "LUNCH BREAK", "OUT OF CREDITS"];
