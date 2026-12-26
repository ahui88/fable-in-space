// ─────────────────────────────────────────────────────────────────────────────
// PAINT DATA — Still Life, the planet that is a painting. Every word, and what you can paint.
//
// A side trip, not a chapter: nothing here is needed to finish the game. Its choices don't
// change a number first, they change the picture: three empty spots, and what you put there
// stays. The rules (what is finished, what Ida says next) are at the bottom.
// Canon and tone: docs/narrative/story-bible.md.
// ─────────────────────────────────────────────────────────────────────────────

import type { StoryState } from "../story/story";
import type { Line, PersonInfo } from "./storyData";

/** The empty spots, and what can go there. The first name is also what Ida asks for first. */
export const PAINTS = {
  sky: ["dawn", "storm", "moons"],
  lake: ["boat", "swans", "bridge"],
  sitter: ["brave", "menace", "dance"],
} as const;
export type PaintSpot = keyof typeof PAINTS;
export const PAINT_SPOTS = Object.keys(PAINTS) as PaintSpot[];
export type Paint<S extends PaintSpot = PaintSpot> = (typeof PAINTS)[S][number];
export const ART_ENDINGS = ["open", "sold", "signed"] as const;
export type ArtEnding = (typeof ART_ENDINGS)[number];

export interface Art {
  met: boolean;
  sky: Paint<"sky"> | null;
  lake: Paint<"lake"> | null;
  sitter: Paint<"sitter"> | null;
  /** What you painted last, until Ida has seen it. */
  fresh: PaintSpot | null;
  end: ArtEnding | null;
  /** After "open" she keeps repainting: how many times so far. */
  coats: number;
}
export const blankArt = (): Art => ({ met: false, sky: null, lake: null, sitter: null, fresh: null, end: null, coats: 0 });

export type PaintEvent = "metIda" | "idaSaw" | `paint ${PaintSpot} ${Paint}` | `art ${ArtEnding}`;

export const PAINT_PEOPLE = {
  ida: {
    name: "Ida Umber", job: "Painter. This is hers. All of it", voice: 190,
    barks: ["Don't lean on the horizon.", "That tree took me a year. It's meant to look like that.", "I used to do portraits. People kept moving.", "If you get blue on you, it's yours now."],
    after: {
      open: ["I've moved the hill. It was looking at me.", "It isn't finished. It isn't FINISHED! Ha!"],
      sold: ["Please don't touch the view.", "I've bought a very small canvas. It's got edges. I'm being careful."],
      signed: ["Ask the artist. He's over there, with the sword.", "Nobody's asked me what it MEANS in days. It's wonderful."],
    },
    emotes: { nod: "Lovely. Hold that. ...No, it's gone.", dance: "I'd need a wider brush.", mock: "I could paint that. I'd rather not.", threaten: "Careful. I can paint a cliff faster than you can stop." },
  },
  bertram: {
    name: "Bertram", job: "A gentleman. Oil on canvas", voice: 128,
    barks: ["I'd wave, but I'd smudge.", "Is there something on my nose? I can't check.", "One gets used to the breeze. It's the birds."],
    after: {
      open: ["I took a STEP yesterday. I'll take another when I've got over it.", "I've seen the back of my own hat. Splendid hat."],
      sold: ["Do keep behind the rope. I don't make the rules. I'm in them.", "Somebody from an office looked at me for an hour. I think he was crying."],
      signed: ["I'm told I'm an 'early work'. Of YOURS. I'm forty.", "A critic called me 'flat'. Well. YES."],
    },
    emotes: { nod: "I'd return that, if I bent.", dance: "How do your legs know?", mock: "I say. Was that my pose?", threaten: "Sir, I am ninety percent linseed." },
  },
} satisfies Record<string, PersonInfo>;
export type PaintPersonId = keyof typeof PAINT_PEOPLE;

const notYet = { text: "Not yet. I need to look at it some more.", to: null };

export const PAINT_LINES: Record<string, Line> = {
  "ida hello": { who: "ida", text: "Mind the edge, it's wet. You're not from Head Office? Good. They ordered a view, forty years ago. They haven't got a window that opens, you see. I ran past the edge of the canvas, and then I just... kept going.", choices: [
    { text: "You painted a PLANET?", to: "ida planet", tone: "funny" },
    { text: "It stops over there.", to: "ida stops" },
    { text: "What do they pay?", to: "ida pay" },
  ] },
  "ida planet": { who: "ida", text: "Only the front of it. It was a perfectly good rock. Now it's got weather.", to: "ida ask" },
  "ida stops": { who: "ida", text: "It does. In three places. I've been looking at them for nine years. Every time I know what goes there, I go and have some soup, and then I don't.", to: "ida ask" },
  "ida pay": { who: "ida", text: "Nine hundred, on completion. That's the trouble with completion. The day it's finished, they come and collect it. And I live here.", to: "ida ask" },
  "ida ask": { who: "ida", text: "You've got fresh eyes. Bloodshot, but fresh. There's a brush at every empty bit: the sky, the lake, and poor Bertram's frame. Put in whatever belongs there. I won't look.", to: null, event: "metIda" },
  "ida nudge sky": { who: "ida", text: "The sky just stops. The brush is up on the hill. Don't overthink it. I overthought it for nine years.", to: null },
  "ida nudge lake": { who: "ida", text: "There's a hole in my lake. It isn't deep. It's about as deep as paper. The brush is on the shore.", to: null },
  "ida nudge sitter": { who: "ida", text: "Bertram has been standing next to an empty frame for forty years. Somebody has to be in it. He's got terribly polite about it.", to: null },

  "ida on dawn": { who: "ida", text: "Oh. It's MORNING. I haven't had a morning since I ran out of pink.", to: "ida next", event: "idaSaw" },
  "ida on storm": { who: "ida", text: "A STORM? I'd never have dared. My washing's out. ...No, leave it. It's magnificent.", to: "ida next", event: "idaSaw" },
  "ida on moons": { who: "ida", text: "Two moons. Who needs two? ...They look as if they've been talking all night. I'm glad they've got each other.", to: "ida next", event: "idaSaw" },
  "ida on boat": { who: "ida", text: "A little boat! That's funny. The man who ordered all this wanted a boat in it. He said he'd come and look at it after lunch.", to: "ida next", event: "idaSaw" },
  "ida on swans": { who: "ida", text: "Swans! They've gone straight for Bertram. They know a man who can't run.", to: "ida next", event: "idaSaw" },
  "ida on bridge": { who: "ida", text: "A bridge to nowhere. No, wait. A bridge FROM nowhere. That's much more hopeful.", to: "ida next", event: "idaSaw" },
  "ida on brave": { who: "ida", text: "That's you, looking as if somebody's about to be rescued. Very noble. The nose is better than yours.", to: "ida next", event: "idaSaw" },
  "ida on menace": { who: "ida", text: "That's you. The eyes follow people round the meadow. They followed ME round the meadow. I've had to turn it a bit.", to: "ida next", event: "idaSaw" },
  "ida on dance": { who: "ida", text: "You've painted yourself DANCING. In oils. Do you know how long that takes to dry? ...It's the best thing in the place.", to: "ida next", event: "idaSaw" },

  "ida choice": { who: "ida", text: "Well. That's that. It's finished. ...I've never said that word in here before. It echoes. They'll be along with a van. You tell me, courier. What do I do with a finished planet?", choices: [
    { text: "Leave one corner empty.", to: "ida open", event: "art open", deed: "leftACorner", tone: "good" },
    { text: "Sell it. I'll carry the money.", to: "ida sold", event: "art sold", deed: "soldTheView", tone: "evil", note: () => "900 credits" },
    { text: "Let me sign it. With MY name.", to: "ida signed", event: "art signed", deed: "signedIt", tone: "funny" },
    { text: "Let me look at it a bit longer.", to: null },
  ] },
  "ida open": { who: "ida", text: "One corner. ...But then it isn't finished, is it? They can't collect it till it's FINISHED! Forty years, and I could simply have stopped an inch early. Come back and look. It'll be different every time.", to: null },
  "ida sold": { who: "ida", text: "Nine hundred. They'll hang it in a corridor. ...Go on, take it. It was your finish. I've got a small canvas somewhere. I'll start with something I can lift.", to: null },
  "ida signed": { who: "ida", text: "You've put your name on it. In RED. ...Then they'll send the van to YOU. Oh, that's good. I'm nobody again! I haven't been nobody in forty years.", to: null },
  "ida after open": { who: "ida", text: "It was a field of onions this morning. I changed my mind. I'm allowed to. It isn't finished.", to: null },
  "ida after sold": { who: "ida", text: "Mind the velvet rope. We're a view now. People are very quiet around a view. You could hear a price drop.", to: null },
  "ida after signed": { who: "ida", text: "There's a critic who comes on Thursdays. He says you've got a 'muscular line'. I told him you've got a muscular everything.", to: null },

  "bertram hello": { who: "bertram", text: "Good day. Forgive me if I don't shake hands. I'm oil. I was asked to hold this pose, and nobody has come to say 'that'll do'.", choices: [
    { text: "How long has it been?", to: "bertram long" },
    { text: "You're allowed to move, you know.", to: "bertram move" },
    { text: "That'll do, Bertram.", to: "bertram done", tone: "good" },
  ] },
  "bertram long": { who: "bertram", text: "Forty years. My left foot has gone to sleep. It has had a whole career down there.", to: null },
  "bertram move": { who: "bertram", text: "Am I? ...No. No, I've been told that before. That was a pigeon.", to: null },
  "bertram done": { who: "bertram", text: "...I beg your pardon? Would you say that again? Slowly? ...Oh. Oh, that's my KNEE. Hello, knee.", to: null },
  "bertram after open": { who: "bertram", text: "I've moved! Slightly! To the left! I've seen the other side of that tree. There isn't one.", to: null },
  "bertram after sold": { who: "bertram", text: "There's a rope now. I've gone back to the pose. One feels it's expected.", to: null },
  "bertram after signed": { who: "bertram", text: "I hear I'm one of yours. How do you do. I'd always pictured somebody with cleaner hands.", to: null },

  "paint sky": { who: "you", text: "The sky stops here, as if somebody had gone to fetch more of it. What belongs up there?", choices: [
    { text: "A sunrise. Everybody's owed one.", to: null, event: "paint sky dawn" },
    { text: "A storm. A big one, with feelings.", to: null, event: "paint sky storm" },
    { text: "Two moons, so neither gets lonely.", to: null, event: "paint sky moons" },
    notYet,
  ] },
  "paint lake": { who: "you", text: "There's a hole in the middle of the lake, and in the hole there's paper. Something ought to be there.", choices: [
    { text: "A little boat.", to: null, event: "paint lake boat" },
    { text: "Swans. Angry ones.", to: null, event: "paint lake swans" },
    { text: "Half a bridge.", to: null, event: "paint lake bridge" },
    notYet,
  ] },
  "paint sitter": { who: "you", text: "An empty frame, as tall as a door. The plaque says 'SOMEBODY'. I suppose that's me.", choices: [
    { text: "Me, looking brave.", to: null, event: "paint sitter brave" },
    { text: "Me, looking like trouble.", to: null, event: "paint sitter menace" },
    { text: "Me, dancing.", to: null, event: "paint sitter dance" },
    notYet,
  ] },
};

/** Told on a small card once, when the curtain opens. */
export const PAINT_NEWS: Record<PaintSpot, string> = { sky: "The sky", lake: "The lake", sitter: "The portrait" };

export const PAINT_QUEST = "Still Life";
/** What to do next, or null once it's all been decided. */
export function paintObjective(a: Art): string | null {
  if (a.end) return null;
  if (!a.met) return "Ask the painter why the sky stops";
  if (a.fresh) return "Show Ida what you've painted";
  const next = nextSpot(a);
  return next ? { sky: "Paint the missing sky. The brush is on the hill", lake: "Paint something on the lake", sitter: "Paint somebody into the empty frame" }[next] : "Tell Ida what to do with a finished planet";
}

// ── Rules ────────────────────────────────────────────────────────────────────

export const nextSpot = (a: Art): PaintSpot | null => PAINT_SPOTS.find((s) => a[s] === null) ?? null;
/** On the galaxy map once the first delivery is done. */
export const canPaint = (s: StoryState): boolean => s.stage === "done";

export function paintLine(who: PaintPersonId, s: StoryState): string | null {
  const { art } = s;
  if (who === "bertram") return art.end ? `bertram after ${art.end}` : "bertram hello";
  if (art.end) return `ida after ${art.end}`;
  if (!art.met) return "ida hello";
  if (art.fresh) return `ida on ${art[art.fresh]}`;
  const next = nextSpot(art);
  return next ? `ida nudge ${next}` : "ida choice";
}

/** The sky on this visit. Ida keeps changing it, once she's allowed to. */
export function artNow(a: Art): Pick<Art, "sky" | "lake"> {
  if (a.end !== "open" || a.coats === 0) return a;
  const turn = <T>(all: readonly T[], from: T | null, by: number): T => all[((from === null ? 0 : all.indexOf(from)) + by) % all.length];
  return { sky: turn(PAINTS.sky, a.sky, a.coats), lake: turn(PAINTS.lake, a.lake, a.coats * 2) };
}

/** Reads a save. Anything strange is simply not painted yet. */
export function readArt(saved: unknown): Art {
  const a = blankArt();
  if (typeof saved !== "object" || saved === null) return a;
  const v = saved as Record<string, unknown>;
  const pick = <T extends string>(all: readonly T[], x: unknown): T | null => (all.includes(x as T) ? (x as T) : null);
  a.met = v.met === true;
  a.sky = pick(PAINTS.sky, v.sky);
  a.lake = pick(PAINTS.lake, v.lake);
  a.sitter = pick(PAINTS.sitter, v.sitter);
  a.fresh = pick(PAINT_SPOTS, v.fresh);
  if (a.fresh && a[a.fresh] === null) a.fresh = null;
  if (nextSpot(a) === null) a.end = pick(ART_ENDINGS, v.end);
  a.coats = typeof v.coats === "number" && Number.isFinite(v.coats) ? Math.max(0, Math.floor(v.coats)) % 1000 : 0;
  return a;
}
