// ─────────────────────────────────────────────────────────────────────────────
// GUN DATA (issues #52, #53) — the hero's blasters. One row per gun.
//
// What every gun shares (cooling, overheating, spread, range) is BLASTER in combatData.ts.
// Here is what makes one different. A new gun is a row here, a model made by
// scripts/guns/build.py, and at most one new rule in combat/combatWorld.ts.
//
// The rule for numbers: a new gun is another way to fight, not a better number. Over a whole
// fight they all do about the same damage (guns.test.ts checks it). See "The five blasters"
// in the combat spec.
// ─────────────────────────────────────────────────────────────────────────────

import type { SoundName } from "../fx/sounds";
import type { BountyId } from "./workData";

/** Red, green, blue. Above 1 is brighter than white. */
export type Light = [number, number, number];

/** How you get it. */
export type GunSource =
  | { by: "start" }
  /** Beat all of these at least once. */
  | { by: "bounties"; ids: BountyId[] }
  /** An item in a shop (storyData.ts has the price). */
  | { by: "shop" }
  /** Built at the ship's workbench, for credits. */
  | { by: "bench"; price: number };

export interface Gun {
  name: string;
  description: string;
  from: GunSource;
  /** For your hero's screen, while you don't have it. */
  hint: string;
  shotsPerSecond: number;
  /** Per shot, or per drop for one that sprays. */
  damage: number;
  /** Damage of a shot when the gun is as hot as it gets. In between it grows with the heat. */
  hotDamage?: number;
  /** Heat per shot, 0 to 1. */
  heat: number;
  /** Seconds after a shot before it cools, if not the usual. Longer than the time between shots, or it would never overheat. */
  coolDelay?: number;
  boltSpeed: number;
  /** How much one hit wears down a shield. A shield takes 8. */
  shieldWear: number;
  knockback: number;
  /** How hard the camera shakes. */
  kick: number;
  /** Many drops at once, in a cone (degrees, half). Full damage up to `near` meters, `least` of it from `far` on. `fall`: m/s² down. */
  spray?: { drops: number; cone: number; near: number; far: number; least: number; range: number; fall: number };
  /** The shot goes on to one more robot, this many meters away at most. */
  jump?: { range: number; damage: number };
  /**
   * What flies: its shape, meters, and color (cold, and hot if that differs). Never red: red bolts are the robots'.
   * "label": one of its own labels, `width` wide, on a streak of light `height` thick and `length` long.
   */
  shot: { shape: "bar" | "drop" | "ring" | "label"; width: number; height: number; length: number; color: Light; hotColor?: Light; sound: SoundName };
  /** What every hit leaves on the robot. */
  marks?: { kind: "labels"; texts: string[] } | { kind: "soup" };
  look: {
    /** The files in src/assets/guns/. */
    model: string;
    /** Parts that shine: cold, and hot. "heat" warms up shot by shot, "locked" only shows when it's overheated. */
    lights: Record<string, { cold: Light; hot: Light; on: "heat" | "locked" }>;
    /** The heat meter (screen, cells or rings): safe, and from `warnAt` on. `rest`: how many are lit when it's cold. */
    meter?: { safe: Light; warn: Light; rest: number };
    /** Metal that starts to glow. */
    glowing?: string;
    /** A cylinder that turns by one step with every shot. */
    spins?: boolean;
    /** A gauge needle: its angle when cold and when hot, in radians. */
    needle?: [number, number];
    /** Plates that slide apart: meters between each two, when hot. */
    spread?: number;
    /** Where the shot leaves the gun, in meters from the grip: up, and forward. */
    muzzle: [number, number];
  };
}

const EMBER: Light = [1.9, 0.3, 0.04];
const DARK: Light = [0.012, 0.012, 0.014];
const AMBER: Light = [1.15, 0.42, 0.03];
const LIME: Light = [0.62, 1, 0.32];
const TEAL: Light = [0.16, 1.1, 0.95];
const WARNING: Light = [1.8, 0.4, 0.1];

export const GUNS = {
  returnToSender: {
    name: "Return to Sender",
    description: "A parcel scanner. Point it at what you don't want and send it back.",
    from: { by: "start" },
    hint: "",
    shotsPerSecond: 6, damage: 5, heat: 0.12, boltSpeed: 60, shieldWear: 1, knockback: 0.6, kick: 0.08,
    shot: { shape: "label", width: 0.34, height: 0.05, length: 1.5, color: LIME, sound: "scan" },
    marks: { kind: "labels", texts: ["RETURN TO SENDER", "REFUSED", "NOT AT THIS ADDRESS", "POSTAGE DUE"] },
    look: {
      model: "returnToSender",
      lights: { window: { cold: [1, 0.1, 0.24], hot: EMBER, on: "locked" }, vents: { cold: DARK, hot: EMBER, on: "heat" } },
      meter: { safe: LIME, warn: WARNING, rest: 1 },
      muzzle: [0.099, 0.265],
    },
  },
  formalComplaint: {
    name: "Formal Complaint",
    description: "Slow, heavy, and in writing. Twice as hard on shields. Eight cells, eight complaints, then it needs a moment.",
    from: { by: "bounties", ids: ["intern", "kevins", "gary"] },
    hint: "Settle all three bounties on Overtime.",
    shotsPerSecond: 2.5, damage: 9, heat: 0.12, coolDelay: 0.45, boltSpeed: 75, shieldWear: 2, knockback: 2.2, kick: 0.2,
    shot: { shape: "bar", width: 0.1, height: 0.1, length: 1.3, color: [0.85, 1, 1.4], sound: "complaint" },
    look: {
      model: "formalComplaint",
      lights: { window: { cold: DARK, hot: EMBER, on: "heat" } },
      meter: { safe: AMBER, warn: EMBER, rest: 0 },
      spins: true,
      muzzle: [0.102, 0.318],
    },
  },
  soupOfTheDay: {
    name: "Soup of the Day",
    description: "A cone of hot soup. Terrible up close, for them. From far away it's a light lunch.",
    from: { by: "shop" },
    hint: "Nessa keeps one under the counter at the Company Store.",
    shotsPerSecond: 1.4, damage: 2.5, heat: 0.19, coolDelay: 0.8, boltSpeed: 32, shieldWear: 0.34, knockback: 0.7, kick: 0.24,
    spray: { drops: 6, cone: 5, near: 8, far: 16, least: 0.34, range: 24, fall: 5 },
    shot: { shape: "drop", width: 0.12, height: 0.12, length: 0.16, color: [1.1, 0.55, 0.12], sound: "splash" },
    marks: { kind: "soup" },
    look: {
      model: "soupOfTheDay",
      lights: { window: { cold: [0.25, 0.08, 0.02], hot: [1.7, 0.34, 0.03], on: "heat" } },
      glowing: "coil",
      needle: [2.3, -0.7],
      muzzle: [0.09, 0.3],
    },
  },
  underhand: {
    name: "Underhand",
    description: "The sword's little brother. The hotter it runs, the harder it hits. Stay close to too much.",
    from: { by: "bench", price: 450 },
    hint: "Nan can weld one together at your ship's workbench.",
    shotsPerSecond: 6, damage: 3, hotDamage: 9, heat: 0.12, boltSpeed: 65, shieldWear: 1, knockback: 0.6, kick: 0.08,
    shot: { shape: "bar", width: 0.06, height: 0.06, length: 1, color: [0.2, 1, 0.85], hotColor: [1.3, 1.15, 0.8], sound: "zip" },
    look: {
      model: "underhand",
      lights: { wire: { cold: TEAL, hot: [1.7, 0.34, 0.03], on: "heat" }, lamp: { cold: TEAL, hot: [1.7, 0.34, 0.03], on: "heat" }, vents: { cold: DARK, hot: EMBER, on: "heat" } },
      meter: { safe: TEAL, warn: EMBER, rest: 1 },
      spread: 0.0045,
      muzzle: [0.092, 0.33],
    },
  },
  kindRegards: {
    name: "Kind Regards",
    description: "Head Office's own. Every shot is copied in to the next robot, for their information.",
    from: { by: "bounties", ids: ["employee"] },
    hint: "The Former Employee of the Month still has his. His poster hangs at the Golden Exit.",
    shotsPerSecond: 4.5, damage: 5, heat: 0.12, boltSpeed: 50, shieldWear: 1, knockback: 0.6, kick: 0.07,
    jump: { range: 8, damage: 3 },
    shot: { shape: "ring", width: 0.26, height: 0.035, length: 0, color: [0.5, 0.95, 1.2], sound: "regards" },
    look: {
      model: "kindRegards",
      lights: { window: { cold: [0.75, 0.68, 0.5], hot: EMBER, on: "heat" } },
      meter: { safe: AMBER, warn: EMBER, rest: 1 },
      muzzle: [0.096, 0.325],
    },
  },
} satisfies Record<string, Gun>;

export type GunId = keyof typeof GUNS;
export const GUN_IDS = Object.keys(GUNS) as GunId[];
/** The same rows, without TypeScript insisting that only some of them can spray. */
export const gunOf = (id: GunId): Gun => GUNS[id];
/** What a new game starts with. */
export const FIRST_GUN: GunId = "returnToSender";
