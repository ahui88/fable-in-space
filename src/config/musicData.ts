// MUSIC DATA — "Caper", a big band on a job. Decided 2027-01-01 (Anthony picked "B: Caper").
// One tune, the courier's, in every score. Every score is a pile of layers that start together; which ones you hear changes while it plays.
// Written and played by scripts/music/, from recorded instruments (VSCO 2 CE and VCSL, both CC0).

export type Mood = "calm" | "fight" | "boss" | "smiling" | "home" | "lounge" | "off";
export type ScoreId = "town" | "fight" | "lounge" | "home" | "smile";

interface Score {
  /** Seconds until the next round starts. The recordings ring on a little longer. */
  round: number;
  /** Seconds in a beat: changes wait for one. */
  beat: number;
  /** Always playing, loud or not. */
  layers: string[];
  /** One of these comes on top, a different one each round. "": nobody, so that it doesn't wear out. */
  solos: string[];
}
export const SCORES: Record<ScoreId, Score> = {
  town: { round: 21.81818, beat: 60 / 88, layers: ["bed"], solos: ["tune", "answer", "", "low", "answer", "", "tune", "low", ""] },
  fight: { round: 21.81818, beat: 60 / 176, layers: ["bed", "brass", "boss"], solos: [] },
  lounge: { round: 22.85714, beat: 60 / 84, layers: ["bed"], solos: ["tune", "keys", "", "keys", "tune", ""] },
  home: { round: 29.09091, beat: 60 / 66, layers: ["bed"], solos: ["tune", "", "warm", ""] },
  smile: { round: 17.77778, beat: 60 / 108, layers: ["bed"], solos: ["tune", "choir", "", "tune", ""] },
};
/** What plays for each mood, and how loud its layers are. Solos are always 1. */
export const MOODS: Record<Exclude<Mood, "off">, { score: ScoreId; levels: Record<string, number> }> = {
  calm: { score: "town", levels: { bed: 1 } },
  fight: { score: "fight", levels: { bed: 1, brass: 0.9, boss: 0 } },
  boss: { score: "fight", levels: { bed: 0.85, brass: 0.8, boss: 1 } },
  lounge: { score: "lounge", levels: { bed: 1 } },
  home: { score: "home", levels: { bed: 1 } },
  smiling: { score: "smile", levels: { bed: 1 } },
};
/** Seconds: how long the old score takes to leave, when a fight starts and otherwise. */
export const LEAVES = { fight: 0.35, other: 1.8 };
/** The files start with this much silence. */
export const HEAD = 0.1;

export type Sting = "won" | "boss" | "down";
/** How far the music steps back for one of these, and for how long. */
export const STING = { level: 0.9, duck: 0.25, back: 1.6, for: { won: 2.6, boss: 2.4, down: 3.4 } };
