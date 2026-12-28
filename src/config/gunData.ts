// ─────────────────────────────────────────────────────────────────────────────
// GUN DATA (issue #52) — the hero's blasters. One row per gun.
//
// What every gun shares (cooling, overheating, spread, range) is BLASTER in combatData.ts.
// Here is what makes one different. A new gun is a row here, a model made by
// scripts/guns/build.py, and at most one new rule in combat/combatWorld.ts.
//
// The rule for numbers: a new gun is another way to fight, not a better number. Over a whole
// fight they all do about the same damage. See "The five blasters" in the combat spec.
// ─────────────────────────────────────────────────────────────────────────────

import type { SoundName } from "../fx/sounds";

/** Red, green, blue. Above 1 is brighter than white. */
export type Light = [number, number, number];

export interface Gun {
  name: string;
  description: string;
  shotsPerSecond: number;
  damage: number;
  /** Heat per shot, 0 to 1. */
  heat: number;
  boltSpeed: number;
  /** What flies: meters, and its color. Never red: red bolts are the robots'. */
  shot: { width: number; height: number; length: number; color: Light; sound: SoundName };
  /** Every hit leaves one of these on the robot. */
  labels?: string[];
  look: {
    /** The files in src/assets/guns/. */
    model: string;
    /** The front window: resting, and overheated. */
    window: [Light, Light];
    /** The vents: cold, and overheated. In between they warm up. */
    vents: [Light, Light];
    /** The heat meter: safe, and from `warnAt` on. */
    meter: [Light, Light];
    /** Where the shot leaves the gun, in meters from the grip: up, and forward. */
    muzzle: [number, number];
  };
}

export const GUNS = {
  returnToSender: {
    name: "Return to Sender",
    description: "A parcel scanner. Point it at what you don't want and send it back.",
    shotsPerSecond: 6,
    damage: 5,
    heat: 0.12,
    boltSpeed: 60,
    shot: { width: 0.2, height: 0.05, length: 0.8, color: [0.62, 1, 0.32], sound: "scan" },
    labels: ["RETURN TO SENDER", "REFUSED", "NOT AT THIS ADDRESS", "POSTAGE DUE"],
    look: {
      model: "returnToSender",
      window: [[1, 0.1, 0.24], [1.9, 0.3, 0.05]],
      vents: [[0.012, 0.012, 0.014], [1.9, 0.3, 0.04]],
      meter: [[0.62, 1, 0.32], [1.8, 0.4, 0.1]],
      muzzle: [0.099, 0.265],
    },
  },
} satisfies Record<string, Gun>;

export type GunId = keyof typeof GUNS;
/** What a new game starts with. */
export const FIRST_GUN: GunId = "returnToSender";
