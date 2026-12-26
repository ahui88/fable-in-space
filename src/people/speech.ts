// ─────────────────────────────────────────────────────────────────────────────
// SPEECH — turns a written line into what a mouth does while saying it.
//
// English spelling is a mess, but nobody reads lips that closely. What gives a fake mouth
// away is simpler: lips that don't close on M, B and P, a jaw that flaps at one steady
// beat, and no pauses. So: letters become 17 kinds of sounds, each with its own length;
// stressed syllables open wider; commas and full stops are silence. Sounds next to each
// other melt together (coarticulation): the mouth is already round before the "oo" comes.
//
// No Babylon in here.
// ─────────────────────────────────────────────────────────────────────────────

import { SOUNDS, SPEECH, type Muscle, type Pull, type Sound } from "../config/faceData";
import { between, type Chance } from "./random";

export interface Spoken {
  sound: Sound;
  /** Seconds since the line began: when this sound starts, and how long it lasts. */
  at: number;
  length: number;
  /** How wide the mouth goes: about 0.5 mumbled .. 1.4 shouted. */
  force: number;
}
/** A word that gets a nod, a raised brow or a hand. */
export interface Beat {
  at: number;
  strength: number;
  /** The end of a question: the brows go up with the voice. */
  asks?: boolean;
}
export interface Plan {
  sounds: Spoken[];
  beats: Beat[];
  /** When each sentence begins. */
  sentences: number[];
  /** Silences long enough to blink or look away in. */
  pauses: { at: number; length: number }[];
  /** Syllables, for the mumbling voice. `tune`: how much higher than usual, from -1 to 1. */
  syllables: { at: number; tune: number }[];
  length: number;
}

const VOWEL = new Set<Sound>(["ah", "eh", "ih", "iy", "oh", "uw"]);
/** Longest spelling first. */
const SPELLED: [string, Sound[]][] = [
  ["tion", ["sh", "ih", "td"]], ["ough", ["oh"]], ["igh", ["ah", "iy"]], ["eau", ["oh"]],
  ["oo", ["uw"]], ["ee", ["iy"]], ["ea", ["iy"]], ["ou", ["ah", "uw"]], ["ow", ["ah", "uw"]], ["oa", ["oh"]], ["oi", ["oh", "iy"]], ["oy", ["oh", "iy"]],
  ["ai", ["eh", "iy"]], ["ay", ["eh", "iy"]], ["au", ["oh"]], ["aw", ["oh"]], ["ie", ["iy"]], ["ei", ["iy"]], ["ew", ["uw"]], ["ue", ["uw"]],
  ["sh", ["sh"]], ["ch", ["sh"]], ["th", ["th"]], ["ph", ["fv"]], ["wh", ["w"]], ["ck", ["kg"]], ["qu", ["kg", "w"]], ["ng", ["kg"]], ["gh", []], ["kn", ["td"]],
  ["a", ["ah"]], ["e", ["eh"]], ["i", ["ih"]], ["o", ["oh"]], ["u", ["ah"]], ["y", ["iy"]],
  ["b", ["mbp"]], ["p", ["mbp"]], ["m", ["mbp"]], ["f", ["fv"]], ["v", ["fv"]], ["w", ["w"]], ["r", ["r"]], ["l", ["l"]],
  ["t", ["td"]], ["d", ["td"]], ["n", ["td"]], ["s", ["s"]], ["z", ["s"]], ["c", ["kg"]], ["x", ["kg", "s"]], ["j", ["sh"]], ["g", ["kg"]], ["k", ["kg"]], ["q", ["kg"]], ["h", ["h"]],
];
/** Small words that hurry past. */
const SMALL = new Set("a an the of to in on at is it its it's i i'm i've i'll and or but for as be by he she we you your my his her they them that this was with from so if do".split(" "));
const BY_HEART: Record<string, Sound[]> = {
  you: ["iy", "uw"], your: ["iy", "oh"], the: ["th", "eh"], to: ["td", "uw"], do: ["td", "uw"], who: ["h", "uw"], one: ["w", "ah", "td"], was: ["w", "oh", "s"], are: ["ah"], i: ["ah", "iy"], my: ["mbp", "ah", "iy"], me: ["mbp", "iy"], we: ["w", "iy"], he: ["h", "iy"], be: ["mbp", "iy"], she: ["sh", "iy"], go: ["kg", "oh"], no: ["td", "oh"], so: ["s", "oh"], love: ["l", "ah", "fv"], have: ["h", "ah", "fv"], some: ["s", "ah", "mbp"], come: ["kg", "ah", "mbp"],
};

/** The sounds of one word. */
export function soundsOf(word: string): Sound[] {
  const w = word.toLowerCase().replace(/[^a-z0-9']/g, "");
  if (BY_HEART[w]) return BY_HEART[w];
  const letters = w.replace(/'/g, "");
  if (/^\d+$/.test(letters)) return [...letters].flatMap((_, i): Sound[] => (i % 2 ? ["fv", "ah", "iy"] : ["td", "uw"]));
  const out: Sound[] = [];
  for (let i = 0; i < letters.length; ) {
    // A silent e, and double letters.
    if (letters[i] === "e" && i === letters.length - 1 && out.some((s) => VOWEL.has(s))) break;
    if (i > 0 && letters[i] === letters[i - 1] && !"aeiou".includes(letters[i])) {
      i++;
      continue;
    }
    const hit = SPELLED.find(([s]) => letters.startsWith(s, i));
    if (hit) out.push(...hit[1]);
    i += hit ? hit[0].length : 1;
  }
  return out;
}

/** @param pace 1 is usual, more is faster */
export function planSpeech(text: string, chance: Chance, pace = 1): Plan {
  const plan: Plan = { sounds: [], beats: [], sentences: [0], pauses: [], syllables: [], length: 0 };
  const speed = SPEECH.speed * pace;
  let t = 0.12; // a breath in
  const tokens = text.match(/[A-Za-z0-9'’-]+|\.{3}|…|[.,!?;:]/g) ?? [];
  // Which sentence is a question: the voice goes up at its end.
  const asks: boolean[] = [];
  for (const s of text.split(/(?<=[.!?…])\s+/)) asks.push(/\?/.test(s));
  let sentence = 0;
  let sinceBeat = 9;
  tokens.forEach((token, n) => {
    if (/^[.,!?;:…]/.test(token)) {
      const kind = token === "..." || token === "…" ? "dots" : /[.!?]/.test(token) ? "stop" : "comma";
      const length = (SPEECH.pause[kind] / Math.sqrt(speed)) * between(chance, 0.75, 1.3);
      plan.pauses.push({ at: t, length });
      t += length;
      if (kind !== "comma" && n < tokens.length - 1 && !/^[.,!?;:…]/.test(tokens[n + 1])) {
        plan.sentences.push(t);
        sentence++;
      }
      return;
    }
    const sounds = soundsOf(token);
    if (sounds.length === 0) return;
    const small = SMALL.has(token.toLowerCase().replace("’", "'"));
    const loud = token.length > 1 && token === token.toUpperCase() && /[A-Z]{2}/.test(token);
    const last = /^[.!?…]/.test(tokens[n + 1] ?? ".");
    // Nobody stresses every word. Long ones, shouted ones and the end of a thought.
    sinceBeat++;
    const stress = loud ? SPEECH.loud : small ? SPEECH.weak : between(chance, 0.8, 1.05);
    if (loud || (!small && sinceBeat > 2 && (last || token.length > 5) && chance() < 0.7)) {
      plan.beats.push({ at: t + 0.04, strength: loud ? 1.3 : between(chance, 0.45, 0.9) });
      sinceBeat = 0;
    }
    if (last && asks[sentence]) plan.beats.push({ at: t, strength: 0.7, asks: true });
    let vowels = 0;
    // Slow down for the word that matters, and at the end of a sentence.
    const drawl = (small ? 0.8 : 1) * (loud ? 1.3 : 1) * (last ? 1.18 : 1) * between(chance, 0.88, 1.14);
    for (const s of sounds) {
      const isVowel = VOWEL.has(s);
      const main = isVowel && vowels++ === 0;
      const length = (SOUNDS[s].length * drawl * (main ? 1.12 : isVowel ? 0.9 : 1)) / speed;
      plan.sounds.push({ sound: s, at: t, length, force: stress * (main || !isVowel ? 1 : 0.82) * between(chance, 0.9, 1.1) });
      if (isVowel && (main || vowels % 2)) plan.syllables.push({ at: t, tune: (last ? (asks[sentence] ? 0.9 : -0.6) : 0) + (loud ? 0.7 : 0) + (stress - 0.85) + between(chance, -0.25, 0.25) });
      t += length;
    }
    t += 0.012 / speed;
  });
  plan.length = t;
  return plan;
}

/** What the mouth does at a moment. Everything 0 means closed and quiet. */
export function mouthAt(plan: Plan, t: number, out: Pull = {}): Pull {
  const sum: Partial<Record<Muscle, number>> = {};
  let total = 0.12; // silence has a say, too: it closes the mouth in the pauses
  for (const s of plan.sounds) {
    const mid = s.at + s.length / 2;
    const reach = SOUNDS[s.sound].force > 2 ? 0.045 : 0.075;
    const off = Math.max(0, Math.abs(t - mid) - s.length * 0.3);
    if (off > reach * 4) {
      if (s.at > t) break;
      continue;
    }
    const w = SOUNDS[s.sound].force * Math.exp(-((off / reach) ** 1.4));
    total += w;
    const pull = SOUNDS[s.sound].pull as Pull;
    for (const m in pull) {
      // Lips that must close, close. Loud or soft only changes how far things open.
      const amount = m === "press" || m === "fv" ? 1 : s.force * SPEECH.size;
      sum[m as Muscle] = (sum[m as Muscle] ?? 0) + w * amount * (pull[m as Muscle] ?? 0);
    }
  }
  for (const m of ["open", "oo", "ee", "press", "fv"] as const) out[m] = (sum[m] ?? 0) / total;
  return out;
}
