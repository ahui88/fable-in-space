// ─────────────────────────────────────────────────────────────────────────────
// FLIGHT DATA — the Second Notice in a fight: how it flies, what chases it, what it costs.
//
// Everything that attacks you in space is office stationery with an engine.
// Distances in meters, speeds in meters per second. The rules are in flight/dogfight.ts.
// ─────────────────────────────────────────────────────────────────────────────

import type { StoryState } from "../story/story";
import type { Choice, Line } from "./storyData";

export const SHIP = {
  radius: 3.4,
  /** Slowest, normal, fastest without boost. Normal gets faster with a better engine. */
  slow: 0.55, fast: 1.3,
  boost: { factor: 2, drain: 0.4, refill: 0.22, least: 0.15 },
  /** Radians per second: the ship follows where you look. */
  turn: 2.1,
  slide: 18,
  shield: { most: 50, wait: 3.5, perSecond: 16 },
  gun: { every: 0.12, speed: 340, life: 1.35, heat: 0.055, cool: 0.42, coolHot: 0.34 },
  /** Shots bend toward an enemy this close to the crosshair (degrees), and this far away. */
  help: { angle: 5.5, range: 400 },
  junk: { reload: 7, speed: 190, turn: 4, damage: 55, angle: 22, range: 420, life: 5 },
  roll: { time: 0.55, wait: 1.1, slide: 46 },
  trash: { radius: 48, damage: 34, wait: 12 },
  crash: { damage: 14, safe: 2 },
};
/** The edge of the fight. Behind it, Nan turns you round. */
export const SKY = { edge: 420, wall: 520, rocks: 24 };

export type PartId = "hull" | "engine" | "guns" | "junk";
export const PARTS: Record<PartId, { name: string; text: string; unit: string; values: [number, number, number, number]; levels: [string, string, string] }> = {
  hull: { name: "Hull", text: "What's between you and nothing.", unit: "hull", values: [100, 140, 185, 240], levels: ["More tape", "Better tape", "Actual metal"] },
  engine: { name: "Engine", text: "The light stays on. The engine gets faster.", unit: "m/s", values: [46, 52, 58, 65], levels: ["Unclogged filter", "Second-hand turbo", "Somebody's race engine"] },
  guns: { name: "Guns", text: "Technically they're for clearing birds.", unit: "damage a shot", values: [9, 11.5, 14.5, 18], levels: ["Bigger birds", "Rude birds", "No more birds"] },
  junk: { name: "Junk launcher", text: "Throws things you don't need at people you don't like.", unit: "pieces", values: [2, 3, 4, 6], levels: ["Kitchen junk", "Garage junk", "Heirlooms"] },
};
export const PART_IDS = Object.keys(PARTS) as PartId[];
export const PART_PRICES = [150, 350, 700];
/** From this many improvements on, the ship looks patched up inside, and then like a flagship. */
export const NEWER_AT = [4, 9];
export const REFITS: Record<number, { title: string; text: string } | undefined> = {
  2: { title: "The ship is patched up", text: "New panels, new screens, real chairs. Nan says the old parts left on their own." },
  3: { title: "The ship looks like new", text: "Nobody remembers it ever looking like this. Least of all the ship." },
};

export type CraftKind = "reminder" | "notice" | "agent" | "clause" | "contract";
export interface Craft {
  name: string;
  health: number;
  radius: number;
  speed: number;
  turn: number;
  /** How it fights: loops in and out, rams, keeps its distance, or sits on something bigger. */
  style: "loop" | "ram" | "stand" | "mounted" | "mother";
  /** Shots: seconds between bursts, shots in a burst, angle between them, damage, speed. */
  gun: { every: number; burst: number; fan: number; damage: number; speed: number; range: number } | null;
  /** Damage when it hits you with itself. */
  ram: number;
}
export const CRAFT: Record<CraftKind, Craft> = {
  reminder: { name: "Friendly Reminder", health: 90, radius: 3.2, speed: 52, turn: 1.25, style: "loop", gun: { every: 1.7, burst: 4, fan: 0, damage: 9, speed: 175, range: 310 }, ram: 10 },
  notice: { name: "Final Notice", health: 24, radius: 2.6, speed: 74, turn: 0.95, style: "ram", gun: null, ram: 24 },
  agent: { name: "Collections Agent", health: 330, radius: 6, speed: 26, turn: 0.7, style: "stand", gun: { every: 2.1, burst: 2, fan: 4, damage: 9, speed: 140, range: 380 }, ram: 20 },
  clause: { name: "Subclause", health: 170, radius: 6, speed: 0, turn: 0, style: "mounted", gun: { every: 3.1, burst: 2, fan: 0, damage: 7, speed: 125, range: 420 }, ram: 20 },
  contract: { name: "The Fine Print", health: 900, radius: 13, speed: 9, turn: 0.25, style: "mother", gun: { every: 3.4, burst: 1, fan: 7, damage: 9, speed: 95, range: 450 }, ram: 25 },
};
/** At most this many shoot at once, or it's no fight but a firing squad. */
export const SHOOTERS = 2;

export type EncounterId = "repo" | "pirates" | "escort" | "late" | "patrol" | "blockade";
export interface Encounter {
  title: string;
  detail: string;
  waves: CraftKind[][];
  pay: number;
  /** What they'd take to leave you alone. Zero: they wouldn't. */
  toll: number;
}
export const ENCOUNTERS: Record<EncounterId, Encounter> = {
  repo: { title: "REPO MEN", detail: "They've come for the ship. They've brought a form.", waves: [["reminder", "reminder"], ["reminder", "reminder", "notice"]], pay: 70, toll: 25 },
  pirates: { title: "BUDGET PIRATES", detail: "Your first raid is free. After that it's a subscription.", waves: [["reminder", "reminder", "notice"], ["agent", "reminder"]], pay: 90, toll: 40 },
  escort: { title: "COMPANY ESCORT", detail: "Consolidated Everything would like a word. Several, in small print.", waves: [["agent", "reminder", "reminder"], ["notice", "notice", "reminder", "reminder"]], pay: 130, toll: 60 },
  late: { title: "LATE MAIL", detail: "The company has changed hands. Nobody has told them.", waves: [["agent", "reminder", "reminder"], ["notice", "notice", "reminder", "reminder"]], pay: 130, toll: 60 },
  patrol: { title: "LOOKING FOR TROUBLE", detail: "Found it.", waves: [["reminder", "reminder"], ["notice", "notice", "reminder"], ["agent", "reminder", "reminder"]], pay: 80, toll: 0 },
  blockade: { title: "THE BLOCKADE", detail: "Nobody gets to Head Office without an appointment.", waves: [["reminder", "reminder", "notice"], ["agent", "reminder", "reminder"], ["contract"]], pay: 200, toll: 0 },
};
/** More of them, the more often you've won: these join every wave. */
export const patrolWaves = (wins: number): CraftKind[][] => ENCOUNTERS.patrol.waves.map((w) => [...w, ...(["reminder", "notice", "agent", "reminder"] as CraftKind[]).slice(0, Math.min(4, Math.floor(wins / 3)))]);

/** Chance of company on an ordinary flight. Never twice in a row. */
export const COMPANY = 0.45;
/** Nan welds on something extra after every second loss at the blockade: this much hull, at most twice. */
export const NAN_HELPS = { hull: 40, most: 2 };
/** The bill when somebody has to tow you home. */
export const TOW = 40;

/** Said over the radio. */
export const RADIO = {
  start: [["nan", "Seat belts! And somebody hold the stew!"], ["nan", "Company, love. And I haven't got my good apron on."], ["nan", "If you scratch her, you're painting her."]],
  behind: [["dog", "WOOF! (Behind you!)"], ["nan", "Behind you, love! No, the OTHER behind you!"]],
  notice: [["nan", "Paper plane! Roll out of its way!"]],
  agent: [["nan", "That's a filing cabinet. With guns. Whatever next."]],
  contract: [["nan", "That's not a ship, that's a CONTRACT. Shoot the bits that stick out!"]],
  open: [["nan", "The signature! Shoot it where it wants you to sign!"]],
  low: [["nan", "There's a draft in the galley, love. There wasn't a wall there before."], ["nan", "We're losing the nice curtains!"]],
  edge: [["nan", "Wrong way, love. The fight's behind you."]],
  won: [["nan", "That's them told. Stew's still warm."], ["nan", "Lovely. Now wipe your feet."]],
  kill: [["nan", "One less!"], ["nan", "Return to sender!"], ["nan", "Paid in full!"]],
  crash: [["nan", "That was a ROCK. It was there the whole time."]],
  crew: [["tilly", "I threw a SINK at him! Can I throw another one?"], ["pip", "I've filed an objection! And I've closed my eyes!"], ["lou", "Ooh, it's like the slot machines, but you win!"], ["vesper", "Do aim for the upholstery. It lowers morale."]],
} satisfies Record<string, [string, string][]>;
export type RadioCue = Exclude<keyof typeof RADIO, "crew">;

const fight = (text: string): Choice => ({ text, to: null, event: "sky fight" });
const pay = (id: EncounterId): Choice => ({ text: "Pay them to go away.", to: "sky paid", event: "sky pay", if: (s: StoryState) => s.fleet.toll(id) > 0 && s.credits >= s.fleet.toll(id), note: (s: StoryState) => `${s.fleet.toll(id)} credits` });
export const FLIGHT_LINES: Record<string, Line> = {
  "sky first": { who: "nan", text: "We've got company. Repo men! They say they've come for the ship. I told them it's MY kitchen, they said it's their KITCHEN now. Are you going to stand for that?", choices: [fight("I'll take the wheel."), pay("repo"), { text: "Turn back. I'm not ready.", to: null }] },
  "sky repo": { who: "nan", text: "Repo men again. Same two envelopes. You'd think they'd take a hint, or a photograph.", choices: [fight("I'll take the wheel."), pay("repo"), { text: "Turn back.", to: null }] },
  "sky pirates": { who: "nan", text: "Pirates! Budget ones. They'd like to interest us in being robbed. There's a loyalty scheme.", choices: [fight("I'll take the wheel."), pay("pirates"), { text: "Turn back.", to: null }] },
  "sky escort": { who: "nan", text: "That's a company escort. They say you're a 'valued stakeholder'. I didn't like how they said 'stake'.", choices: [fight("I'll take the wheel."), pay("escort"), { text: "Turn back.", to: null }] },
  "sky late": { who: "nan", text: "That's a company escort. The company's under new management, but nobody's told THEM. Their memo must be in the post.", choices: [fight("I'll take the wheel."), pay("late"), { text: "Turn back.", to: null }] },
  "sky paid": { who: "nan", text: "They've gone. They gave me a RECEIPT. The dog barked at it. He thinks he's being replaced.", to: null },
};
