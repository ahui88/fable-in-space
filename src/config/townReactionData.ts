// TOWN REACTION DATA — what people in the street do when a fight starts, and when they see who's coming.
// Decided 2026-12-28 (Anthony: "a mix"): a nobody makes them hide, a loved hero gets cheers, a feared one makes them run.
import type { PersonId } from "./storyData";

type Two = [number, number];

/** What the town thinks of you. */
export type Standing = "nobody" | "loved" | "feared";

export const NERVES = {
  /** Good and evil go from -100 to 100. The same numbers as in the rumors about you. */
  lovedFrom: 40,
  fearedFrom: -40,
  /** A robot (or you, if you're feared) this near to somebody is their problem. Meters. */
  alarm: 22,
  /** Shots with no robots around count too, this near and for this long. */
  shot: { near: 14, seconds: 3.5 },
  /** Seconds until somebody understands what's going on. */
  flinch: [0.12, 0.7] as Two,
  /** Nobody hides this near to the danger, and whoever is found there runs again, after a moment. */
  tooClose: { nobody: 4, loved: 5.5, feared: 7 },
  found: 3.2,
  patience: 0.8,
  /** How long it has to be quiet before they come out. Seconds. */
  quiet: { nobody: [1.5, 5], loved: [0.3, 1.4], feared: [6, 11] } as Record<Standing, Two>,
  /** The feared one has to be this far away, too. */
  gone: 9,
  /** Afterwards: a careful look around, or applause. Seconds. */
  look: { nobody: [1.6, 3.6], loved: [4, 7], feared: [0, 0] } as Record<Standing, Two>,
  applause: 18,
  /** Hands up when a feared hero comes this near, down when he's this far. */
  handsUp: 3,
  handsDown: 5.2,
  /** Then they leave him alone for a while, and he them. Seconds. */
  handsAgain: 7,
  /** How long they do one thing while they watch. Seconds. */
  watch: [3, 6] as Two,
  /** Nobody runs around forever: after this many seconds they duck where they are. */
  tired: 11,
};

/** Meters per second: exactly as fast as the recorded steps, or the feet would slide. */
export const PACE = { man: { walk: 1.402, run: 5.839 }, woman: { walk: 1.295, run: 5.379 } };

/** The crate stacks along the street (world/miningTown.ts): their middle, and how much room they need. */
export const CRATES: Two[] = [[-3.3, -19.04], [4.84, -4.45], [-4.23, -7.69]];
export const CRATE = { behind: 1.5, beside: 0.5, /** Nobody walks nearer to the middle than this. */ around: 1.25, /** Two people need this much room. */ apart: 0.85 };

/** Where to stand behind the windows, in the house's own meters. `glass`: near enough to lean on it. */
export const WINDOWS: Record<string, { at: Two; glass: boolean }[]> = {
  saloon: [{ at: [-0.55, 2.5], glass: true }, { at: [-0.55, -2.5], glass: true }],
  clinic: [{ at: [-0.55, 2.5], glass: true }, { at: [-0.55, -2.85], glass: true }],
  store: [{ at: [-1.22, -2.3], glass: false }, { at: [-0.55, 2.15], glass: true }],
  office: [{ at: [-0.55, 2.35], glass: true }, { at: [-0.55, -3.65], glass: true }],
};
/**
 * The yard behind the gate is where most fights are. The gate is shut, so it's safe to watch: they come running.
 * `spots`: where they stand. `way`: from the street through the square, past the pedestal, Dot and Marl.
 */
export const GATE = {
  z: 22,
  spots: [[-1.2, 20.2], [1.1, 20.3], [-2.5, 20.5], [2.4, 20.6], [0, 19.2]] as Two[],
  way: [[2.1, -0.4], [2.1, 2.6], [0.1, 6.6], [0.1, 13.6]] as Two[],
  /** How many of them care: a nobody's fight, a loved hero's. */
  curious: { nobody: 0.6, loved: 1, feared: 0 } as Record<Standing, number>,
  /** Seconds until they've heard it. */
  hears: [0.6, 3.5] as Two,
  /** Afterwards: a last look, or applause until he has come out. Seconds. */
  look: { nobody: [2, 4], loved: [9, 13], feared: [0, 0] } as Record<Standing, Two>,
};

/** The way in, from the street: in front of the porch, over the doorstep, and past the doors. */
export const WAY_IN: Two[] = [[3.2, 0], [1, 0], [-1.05, 0]];

/** What people go around: x, z and how wide. */
export const OBSTACLES: [number, number, number][] = [
  ...CRATES.map(([x, z]): [number, number, number] => [x, z, 1.15]),
  [-6.4, -21, 0.3], [6.4, -21, 0.3], [-6.4, -8, 0.3], [6.4, -8, 0.3], [6.7, -8.7, 0.55], [-6.6, -10.9, 0.5],
];

/** Doesn't duck. Folds her arms at the robots until they're ashamed. */
export const FEARLESS: readonly PersonId[] = ["dot"];

/** ConEv measures everything. The sign comes out of the ground after some fights. */
export const LUNCH_SIGN = {
  /** Shorter fights aren't worth the electricity. Seconds. */
  least: 6,
  /** The first long one always gets a sign, then this share. */
  chance: 0.3,
  /** Seconds after the fight, how long it stays, and how long it takes to come up. */
  after: 1.6,
  stays: 24,
  rise: 0.9,
  /** It drops before you walk into it: this near, plus this many seconds of the way you're running at it. */
  shy: { near: 1.5, seconds: 0.5 },
  drop: 0.3,
  /** Hatches in the middle of the street, between the two lanes, and in the yard. The one you see best is used. */
  spots: [[0, -6], [0, -11], [0, -16], [0, -23.1], [4.6, -12.6], [-4.5, -13.8], [3.4, 7.6], [-3.2, 5.6]] as Two[],
  /** Looking the other way? It waits this long for you. Seconds. */
  patience: 12,
  /** High enough to read it over his own head. */
  size: { wide: 1.9, high: 1.28, up: 1.5 },
  top: "THIS FIGHT TOOK",
  bottom: ["It will be deducted from\neverybody's lunch.", "Lunch has been adjusted.\nThank you for watching.", "Lunch is now\na state of mind."],
};
export const fightTime = (seconds: number): string => {
  const s = Math.max(1, Math.round(seconds));
  return s < 60 ? `${s} SEC` : `${Math.floor(s / 60)} MIN ${s % 60} SEC`;
};
