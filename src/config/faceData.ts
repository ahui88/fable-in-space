// ─────────────────────────────────────────────────────────────────────────────
// FACE DATA — every number behind a face: which muscles make a feeling, how fast it
// comes and goes, what the mouth does for each sound, and who is more expressive.
//
// A feeling is never a switch. These are targets: people/expression.ts pulls each muscle
// toward its target with its own speed and delay, lets the peak relax, and keeps it
// moving a little. To change how an emotion looks, change the numbers here and look at
// faces.html (npm run dev). The muscles themselves are sculpted by scripts/build-faces.py.
// ─────────────────────────────────────────────────────────────────────────────

/** L and R are the person's own left and right. */
export const MUSCLES = [
  "browInL", "browInR", "browUpL", "browUpR", "browDownL", "browDownR",
  "blinkL", "blinkR", "squintL", "squintR",
  "sneerL", "sneerR", "smileL", "smileR", "frownL", "frownR",
  "open", "oo", "ee", "press", "fv", "chin", "aside",
] as const;
export type Muscle = (typeof MUSCLES)[number];
export type Pull = Partial<Record<Muscle, number>>;

/** Muscles that move together, and their timing. */
export type Part = "brows" | "lids" | "cheeks" | "mouth";
export const PART_OF: Record<Muscle, Part> = {
  browInL: "brows", browInR: "brows", browUpL: "brows", browUpR: "brows", browDownL: "brows", browDownR: "brows",
  blinkL: "lids", blinkR: "lids", squintL: "cheeks", squintR: "cheeks", sneerL: "cheeks", sneerR: "cheeks",
  smileL: "mouth", smileR: "mouth", frownL: "mouth", frownR: "mouth",
  open: "mouth", oo: "mouth", ee: "mouth", press: "mouth", fv: "mouth", chin: "mouth", aside: "mouth",
};
/** Seconds to get most of the way there. Letting go takes longer than pulling. */
export const TIMING: Record<Part, { on: number; off: number; delay: number }> = {
  brows: { on: 0.2, off: 0.55, delay: 0 },
  lids: { on: 0.16, off: 0.4, delay: 0.02 },
  cheeks: { on: 0.3, off: 0.75, delay: 0.07 },
  mouth: { on: 0.3, off: 0.7, delay: 0.05 },
};

export type Feeling =
  | "calm" | "warm" | "happy" | "laugh" | "fond" | "proud" | "smug"
  | "sad" | "worried" | "angry" | "annoyed" | "shocked" | "puzzled" | "thinking" | "dry" | "forced" | "pain" | "effort";

export interface FeelingLook {
  /** What the face does. Several: one is picked each time, so it never looks quite the same. */
  poses: Pull[];
  /** How much of the peak is left after a moment, 0..1. */
  hold: number;
  /** Seconds at the peak before it relaxes. */
  peak: number;
  /** Head, in degrees: down is positive. The tilt goes to either side. */
  nod?: number;
  tilt?: number;
  /** Chest, in degrees: forward is positive. */
  lean?: number;
  /** Shoulders, 0..1 up. */
  shrug?: number;
  /** How big gestures and speech are. */
  energy?: number;
  /** How often they blink. */
  blinks?: number;
  /** How much of the time they look you in the eye, compared to usual. */
  contact?: number;
  /** Breaths, compared to usual. */
  breath?: number;
}

/** The first pose leans on one side of the face; people/expression.ts mirrors it for people who favor the other side. */
export const FEELINGS: Record<Feeling, FeelingLook> = {
  calm: { poses: [{}, { smileL: 0.05, smileR: 0.02 }, { browUpL: 0.05, browUpR: 0.02 }], hold: 1, peak: 1 },
  warm: { poses: [{ smileL: 0.36, smileR: 0.27, squintL: 0.22, squintR: 0.18, browUpL: 0.1, browUpR: 0.07 }, { smileL: 0.3, smileR: 0.34, squintL: 0.2, squintR: 0.24, browInL: 0.14, browInR: 0.1 }], hold: 0.7, peak: 1.6, tilt: 3, energy: 1 },
  happy: { poses: [{ smileL: 0.72, smileR: 0.6, squintL: 0.55, squintR: 0.48, browUpL: 0.22, browUpR: 0.16, open: 0.1 }, { smileL: 0.62, smileR: 0.7, squintL: 0.5, squintR: 0.56, browUpL: 0.12, browUpR: 0.2, open: 0.06 }], hold: 0.62, peak: 1.4, nod: -2, tilt: 2.5, energy: 1.2, breath: 1.15 },
  laugh: { poses: [{ smileL: 0.86, smileR: 0.76, squintL: 0.95, squintR: 0.85, open: 0.42, sneerL: 0.18, sneerR: 0.12, browUpL: 0.18, browUpR: 0.12 }, { smileL: 0.78, smileR: 0.84, squintL: 0.85, squintR: 0.95, open: 0.34, sneerL: 0.1, sneerR: 0.18, browInL: 0.2, browInR: 0.24 }], hold: 0.55, peak: 1.3, nod: -5, tilt: 4, lean: -1.5, energy: 1.35, blinks: 0.8, breath: 1.5 },
  fond: { poses: [{ smileL: 0.4, smileR: 0.3, squintL: 0.32, squintR: 0.26, browInL: 0.34, browInR: 0.26, blinkL: 0.08, blinkR: 0.08 }], hold: 0.8, peak: 2.2, nod: 1.5, tilt: 6, lean: 1.2, energy: 0.8, blinks: 0.8, contact: 1.25, breath: 0.9 },
  proud: { poses: [{ smileL: 0.36, smileR: 0.24, browUpL: 0.26, browUpR: 0.2, chin: 0.25, squintL: 0.15, squintR: 0.12, blinkL: 0.08, blinkR: 0.08 }], hold: 0.75, peak: 1.6, nod: -5, lean: -1.8, energy: 1.05, blinks: 0.85 },
  smug: { poses: [{ smileL: 0.5, smileR: 0.08, browUpL: 0.42, browUpR: 0.02, browDownR: 0.18, squintL: 0.2, squintR: 0.3, blinkL: 0.1, blinkR: 0.16, aside: 0.25 }], hold: 0.75, peak: 1.5, nod: -2.5, tilt: 5, lean: -1, energy: 0.9, blinks: 0.7, contact: 1.1 },
  sad: { poses: [{ browInL: 0.85, browInR: 0.75, frownL: 0.42, frownR: 0.5, chin: 0.45, blinkL: 0.16, blinkR: 0.18, press: 0.12 }, { browInL: 0.7, browInR: 0.85, frownL: 0.5, frownR: 0.38, chin: 0.3, blinkL: 0.2, blinkR: 0.16 }], hold: 0.8, peak: 2, nod: 6, tilt: 3, lean: 2.2, energy: 0.6, blinks: 1.15, contact: 0.7, breath: 0.85 },
  worried: { poses: [{ browInL: 0.7, browInR: 0.55, browUpL: 0.2, browUpR: 0.14, ee: 0.22, frownL: 0.22, frownR: 0.3, press: 0.15 }, { browInL: 0.55, browInR: 0.7, browDownL: 0.12, ee: 0.12, frownL: 0.3, frownR: 0.2, aside: -0.2, press: 0.25 }], hold: 0.72, peak: 1.3, nod: 2, tilt: 2, lean: -0.8, shrug: 0.35, energy: 0.95, blinks: 1.7, contact: 0.75, breath: 1.35 },
  angry: { poses: [{ browDownL: 0.95, browDownR: 0.82, sneerL: 0.42, sneerR: 0.22, squintL: 0.42, squintR: 0.36, frownL: 0.26, frownR: 0.34, press: 0.3 }, { browDownL: 0.82, browDownR: 0.95, sneerL: 0.2, sneerR: 0.45, squintL: 0.34, squintR: 0.44, frownL: 0.34, frownR: 0.22, ee: 0.2 }], hold: 0.7, peak: 1.5, nod: 4, lean: 2.4, shrug: 0.2, energy: 1.25, blinks: 0.55, contact: 1.3, breath: 1.35 },
  annoyed: { poses: [{ browDownL: 0.42, browDownR: 0.26, browUpR: 0.14, frownL: 0.22, frownR: 0.12, press: 0.35, blinkL: 0.14, blinkR: 0.12, aside: 0.3 }, { browDownL: 0.36, browDownR: 0.44, sneerL: 0.24, press: 0.2, blinkL: 0.16, blinkR: 0.18, aside: -0.25 }], hold: 0.7, peak: 1.2, nod: 1, tilt: 3.5, energy: 0.95, blinks: 0.9 },
  shocked: { poses: [{ browUpL: 1, browUpR: 0.88, browInL: 0.3, browInR: 0.35, blinkL: -0.16, blinkR: -0.15, open: 0.42, oo: 0.18 }, { browUpL: 0.86, browUpR: 1, browInL: 0.35, browInR: 0.2, blinkL: -0.15, blinkR: -0.16, open: 0.32, ee: 0.12 }], hold: 0.42, peak: 0.55, nod: -3.5, lean: -2.8, shrug: 0.4, energy: 1.25, blinks: 0.6, contact: 1.2, breath: 1.4 },
  puzzled: { poses: [{ browUpL: 0.66, browDownR: 0.55, squintR: 0.3, squintL: 0.08, aside: 0.42, frownR: 0.16, press: 0.18 }, { browDownL: 0.4, browDownR: 0.3, browInL: 0.25, browInR: 0.4, squintL: 0.28, squintR: 0.2, open: 0.07, aside: -0.2 }], hold: 0.78, peak: 1.6, nod: 1, tilt: 8, lean: 1.4, energy: 0.9 },
  thinking: { poses: [{ browDownL: 0.2, browInR: 0.26, browUpR: 0.12, squintL: 0.24, squintR: 0.14, press: 0.3, aside: 0.35 }, { browUpL: 0.18, browUpR: 0.3, press: 0.16, aside: -0.3, chin: 0.2 }], hold: 0.85, peak: 1.6, nod: -1, tilt: 4.5, energy: 0.75, blinks: 0.8, contact: 0.3 },
  dry: { poses: [{ blinkL: 0.2, blinkR: 0.22, browUpL: 0.16, press: 0.14, smileL: 0.08 }, { blinkL: 0.22, blinkR: 0.2, browUpR: 0.12, chin: 0.15 }], hold: 0.9, peak: 1.4, nod: 0.5, tilt: 2, energy: 0.65, blinks: 0.8 },
  // The Morale Adjuster: the mouth is happy, nobody told the eyes.
  forced: { poses: [{ smileL: 0.95, smileR: 0.95, ee: 0.35, open: 0.16, blinkL: -0.12, blinkR: -0.12, browUpL: 0.28, browUpR: 0.28 }], hold: 1, peak: 1, energy: 1.2, blinks: 0.12, contact: 1.4, breath: 1.3 },
  pain: { poses: [{ browDownL: 0.8, browDownR: 0.9, browInL: 0.3, browInR: 0.3, squintL: 1, squintR: 0.85, blinkL: 0.55, blinkR: 0.75, sneerL: 0.55, sneerR: 0.4, ee: 0.55, open: 0.16 }], hold: 0.35, peak: 0.25, nod: 6, shrug: 0.6, breath: 1.6 },
  effort: { poses: [{ browDownL: 0.75, browDownR: 0.65, squintL: 0.4, squintR: 0.45, sneerL: 0.3, sneerR: 0.35, ee: 0.4, open: 0.1 }], hold: 0.6, peak: 0.3, breath: 1.7 },
};

// ── Speech ───────────────────────────────────────────────────────────────────

/** What the mouth does for a kind of sound. `force`: how much it insists, next to its neighbors. `length` in seconds. */
export const SOUNDS = {
  ah: { pull: { open: 0.62, ee: 0.08 }, force: 1, length: 0.125 },
  eh: { pull: { open: 0.42, ee: 0.32 }, force: 1, length: 0.105 },
  ih: { pull: { open: 0.24, ee: 0.42 }, force: 0.9, length: 0.09 },
  iy: { pull: { open: 0.16, ee: 0.72 }, force: 1, length: 0.12 },
  oh: { pull: { open: 0.5, oo: 0.52 }, force: 1.1, length: 0.13 },
  uw: { pull: { open: 0.2, oo: 0.85 }, force: 1.1, length: 0.12 },
  mbp: { pull: { press: 0.85 }, force: 3.2, length: 0.075 },
  fv: { pull: { fv: 0.9, open: 0.05 }, force: 2.6, length: 0.08 },
  w: { pull: { oo: 0.9, open: 0.1 }, force: 1.3, length: 0.07 },
  r: { pull: { oo: 0.36, open: 0.18 }, force: 0.7, length: 0.06 },
  l: { pull: { open: 0.27, ee: 0.1 }, force: 0.7, length: 0.06 },
  td: { pull: { open: 0.14, ee: 0.2 }, force: 0.7, length: 0.055 },
  s: { pull: { open: 0.06, ee: 0.42 }, force: 1.3, length: 0.075 },
  sh: { pull: { open: 0.12, oo: 0.5, ee: 0.1 }, force: 1.4, length: 0.085 },
  th: { pull: { open: 0.2, ee: 0.14 }, force: 0.9, length: 0.06 },
  kg: { pull: { open: 0.24, ee: 0.1 }, force: 0.5, length: 0.055 },
  h: { pull: { open: 0.26 }, force: 0.4, length: 0.05 },
} satisfies Record<string, { pull: Pull; force: number; length: number }>;
export type Sound = keyof typeof SOUNDS;

export const SPEECH = {
  /** 1: calm conversation, about 14 letters a second. These people are always in a bit of a hurry. */
  speed: 1.2,
  /** Seconds of silence. */
  pause: { comma: 0.22, stop: 0.42, dots: 0.62 },
  /** Everything a mouth does while talking, bigger or smaller. */
  size: 1.22,
  /** The jaw of unstressed syllables, next to stressed ones. */
  weak: 0.62,
  /** Words in CAPITALS. */
  loud: 1.35,
};

// ── Eyes and blinks ──────────────────────────────────────────────────────────

export const EYES = {
  /** Seconds between blinks: usual, and never outside these. Every gap is different. */
  blink: { usual: 3.6, least: 0.7, most: 9, close: 0.075, shut: 0.03, open: 0.17 },
  /** Out of 1: two in a row; not quite closed; together with a big look to the side; in a pause while talking. */
  twice: 0.13, half: 0.12, withLook: 0.45, inPause: 0.4,
  /** Degrees the eyes turn in their sockets before the head must do the rest. */
  most: { side: 28, up: 17, down: 22 },
  /** The head joins in from here. Below, only the eyes move. */
  headFrom: 9,
  /** ...and takes this share. */
  headShare: 0.68,
  /** Degrees. Farther than this they turn their feet. */
  headMost: 58,
  /** The lids follow the eyes: how much the upper lid closes per degree down. */
  lidPerDegree: 0.016,
  /** Seconds of looking at you, and away, while listening or talking. */
  listening: { at: [2.6, 6.5], away: [0.5, 1.4] },
  talking: { at: [1.4, 3.8], away: [0.6, 1.9] },
  alone: { at: [0.9, 2.6], away: [1.4, 4.5] },
} as const;

// ── Who is who ───────────────────────────────────────────────────────────────

export interface Temper {
  /** How much shows on this face. 1 is usual. */
  shows?: number;
  /** How big their gestures and nods are. */
  moves?: number;
  /** Blinks, compared to others. */
  blinks?: number;
  /** Where the face rests. */
  rest?: Pull;
  /** What they feel when nothing is going on. */
  mood?: Feeling;
  /** Talks faster or slower. */
  talks?: number;
}
export const TEMPERS: Record<string, Temper> = {
  pip: { shows: 1.1, blinks: 1.5, talks: 1.12, rest: { browInL: 0.16, browInR: 0.1 }, mood: "worried" },
  dot: { shows: 0.95, rest: { browDownL: 0.08, browDownR: 0.12, smileR: 0.05 }, talks: 0.96 },
  doc: { shows: 1.15, blinks: 0.65, moves: 1.1, talks: 1.1, rest: { browUpL: 0.1, browUpR: 0.12 }, mood: "warm" },
  gus: { shows: 0.65, moves: 0.7, talks: 0.88, rest: { browDownL: 0.1, browDownR: 0.08, blinkL: 0.06, blinkR: 0.06 }, mood: "dry" },
  nessa: { shows: 1.05, moves: 1.1, talks: 1.06, rest: { smileR: 0.1 }, mood: "warm" },
  tilly: { shows: 1.2, moves: 1.2, talks: 1.14, rest: { browUpL: 0.08, browUpR: 0.08 }, mood: "warm" },
  marl: { shows: 0.8, moves: 0.7, blinks: 1.2, talks: 0.82, rest: { blinkL: 0.1, blinkR: 0.14 } },
  bo: { shows: 0.6, moves: 0.55, talks: 0.8, blinks: 0.8 },
  nan: { shows: 1, moves: 0.85, talks: 0.94, rest: { smileL: 0.08, browInL: 0.06, browInR: 0.06 }, mood: "warm" },
  vesper: { shows: 0.9, moves: 0.9, talks: 0.92, blinks: 0.6, rest: { browUpL: 0.14, smileL: 0.08 }, mood: "smug" },
  lou: { shows: 1.05, talks: 0.98, rest: { smileL: 0.08, smileR: 0.05 }, mood: "warm" },
  ferris: { shows: 0.55, moves: 0.5, talks: 0.86, blinks: 0.85, rest: { blinkL: 0.08, blinkR: 0.08 }, mood: "dry" },
  odette: { shows: 1.05, talks: 1.04, mood: "warm" },
  flo: { shows: 1.25, moves: 1.25, talks: 1.15, mood: "happy" },
  moss: { shows: 0.75, moves: 0.7, talks: 0.86, mood: "thinking" },
  wren: { shows: 0.8, moves: 0.8, talks: 1, blinks: 0.75 },
  barnaby: { shows: 1.1, moves: 1.1, talks: 1.1, rest: { browInL: 0.12, browInR: 0.14 }, mood: "worried" },
  ottoline: { shows: 1.05, moves: 1, talks: 1.06, rest: { browUpL: 0.08, browUpR: 0.06 }, mood: "warm" },
  ida: { shows: 1, moves: 1, talks: 1, rest: { browUpL: 0.1, squintR: 0.1 }, mood: "thinking" },
  // Forty years in one pose. Only the eyes dare.
  bertram: { shows: 0.6, moves: 0.35, blinks: 0.4, talks: 0.92, rest: { browUpR: 0.2, chin: 0.1 }, mood: "proud" },
  hollis: { shows: 0.8, moves: 0.7, talks: 0.84, rest: { browInL: 0.06, browInR: 0.05 }, mood: "calm" },
};
