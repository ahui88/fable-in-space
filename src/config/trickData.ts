// ─────────────────────────────────────────────────────────────────────────────
// TRICKS — six enemies who can't be hurt until you've worked out how.
//
// Closed, they take nothing. One thing opens each of them, for a few seconds.
// The rules are in src/combat/tricks/, the reasons in docs/design/combat-systems-spec.md
// ("Six bounties with a trick each"). Meters, seconds, health points.
// ─────────────────────────────────────────────────────────────────────────────

import type { AttackData, EnemyData } from "./combatData";
import type { RealLook } from "./realRobotData";

export type TrickId = "kevins" | "gary" | "tiny" | "employee" | "toad" | "committee";

/** Who comes in this body, fights like this. */
export const TRICK_OF: Partial<Record<RealLook, TrickId>> = { crab: "kevins", tortoise: "gary", beetle: "tiny", angler: "employee", toad: "toad", committee: "committee" };

/** Nan calls after this long without an opening: first a hint, then she just says it. */
export const HINT_AFTER = [25, 50] as const;
/** The next try, she doesn't wait. */
export const HINT_AGAIN = 5;
/** Below this much health each of them gets harder. */
export const LATE = 0.5;

const MELEE = { from: 0, canParry: true, leadTime: 0.3, boltSpeed: 0 };
const PURPLE = { ...MELEE, canParry: false };

/** Attacks that a trick starts itself, at the right moment. The brain never picks them. */
export const MOVES = {
  /** The Kevins, from both sides at once. */
  scuttle: { ...PURPLE, name: "charge", to: 0, windup: 0.85, active: 1, recovery: 0.7, cooldown: 0, damage: 14, lungeSpeed: 13, reach: 1, arc: 150, leadTime: 0.2, wallStun: 0.5 },
  /** Gary, as a disc. Parry it. */
  spin: { ...MELEE, name: "spin", to: 0, windup: 1, active: 1.7, recovery: 0.9, cooldown: 0, damage: 14, lungeSpeed: 0, reach: 1.35, arc: 360, leadTime: 0.25 },
  /** The Former Employee, out of the dark. */
  bite: { ...MELEE, name: "bite", to: 0, windup: 0.95, active: 0.45, recovery: 0.8, cooldown: 0, damage: 22, lungeSpeed: 15, reach: 2, arc: 120, leadTime: 0.25 },
  tongue: { ...PURPLE, name: "tongue", to: 0, windup: 0.9, active: 0.15, recovery: 0.35, cooldown: 0, damage: 18, lungeSpeed: 0, reach: 0, arc: 0, leadTime: 0.2 },
  tongueAgain: { ...PURPLE, name: "tongue", to: 0, windup: 0.5, active: 0.15, recovery: 0.35, cooldown: 0, damage: 18, lungeSpeed: 0, reach: 0, arc: 0, leadTime: 0.2 },
  /** Tiny's landing. Done without a warning of his own: his shadow is the warning. */
  dive: { ...PURPLE, name: "dive", to: 0, windup: 0, active: 0, recovery: 0, cooldown: 0, damage: 24, lungeSpeed: 0, reach: 0, arc: 0, leadTime: 0, shockwave: 3.2 },
} satisfies Record<string, AttackData>;

interface TrickData {
  /** He fights with these instead of his colleagues' numbers. Size comes from the poster. */
  enemy: Partial<EnemyData> & Pick<EnemyData, "health" | "attacks">;
  /** How long an opening lasts. */
  open: number;
  /** What a hit shows while he's closed, and what an opening shows. */
  closed: string;
  opened: string;
  /** Nan's first and second call. */
  hints: readonly [string, string];
}

const NOTHING: Pick<EnemyData, "phaseTwo" | "shield"> = { phaseTwo: undefined, shield: undefined };

export const TRICKS: Record<TrickId, TrickData> = {
  kevins: {
    enemy: { ...NOTHING, health: 200, speed: 5, turnSpeed: 9, attacks: [{ ...MELEE, name: "bash", to: 2.3, windup: 0.7, active: 0.2, recovery: 0.9, cooldown: 2.5, damage: 12, lungeSpeed: 6, reach: 1.6, arc: 100, leadTime: 0.1 }] },
    open: 4, closed: "APPROVED", opened: "APPEAL GRANTED",
    hints: ["They only hold up because each one signs for the other, love. Two people that busy never look where they're going.", "Stand between the crabs. When they both come at you, step aside. Let them meet."],
  },
  gary: {
    enemy: { ...NOTHING, health: 330, heavyweight: true, speed: 2.8, turnSpeed: 2.6, attacks: [{ ...MELEE, name: "bash", to: 2.9, windup: 0.8, active: 0.2, recovery: 1, cooldown: 1.6, damage: 20, lungeSpeed: 5, reach: 2.4, arc: 110, leadTime: 0.1 }] },
    open: 5, closed: "FILED", opened: "AUDITED",
    hints: ["He writes down everything you do to that shell. Sooner or later he'll want to settle the bill in person, and he'll be dizzy.", "Wait until he spins at you with red eyes, and parry him. A tortoise on his back is just a bowl."],
  },
  tiny: {
    enemy: { ...NOTHING, health: 300, heavyweight: true, speed: 4.6, turnSpeed: 6, attacks: [{ ...MELEE, name: "leap", to: 3.4, windup: 0.65, active: 0.2, recovery: 0.9, cooldown: 1, damage: 20, lungeSpeed: 9, reach: 2, arc: 100 }] },
    open: 4.5, closed: "NOT ON THE LIST", opened: "GROUNDED",
    hints: ["He's armor all over, that one. Except what he keeps underneath, for flying.", "When he's up in the air, shoot him! Those wings are thinner than my stew."],
  },
  employee: {
    enemy: { ...NOTHING, health: 330, speed: 3.7, attacks: [{ ...MELEE, name: "sweep", to: 4.2, windup: 0.7, active: 0.2, recovery: 0.8, cooldown: 0.9, damage: 16, lungeSpeed: 7, reach: 3, arc: 170, leadTime: 0.2 }] },
    open: 4, closed: "WHO'S ASKING?", opened: "FOUND YOU",
    hints: ["All those lamps, and only one of them's got somebody holding it. Look how they move.", "Hit the lamp that sways and flickers. The ones that hang still are just lamps."],
  },
  toad: {
    enemy: { ...NOTHING, health: 340, speed: 3.2, attacks: [{ ...PURPLE, name: "slam", to: 4.4, windup: 1.05, active: 0.1, recovery: 1.3, cooldown: 2.2, damage: 26, lungeSpeed: 0, reach: 0, arc: 0, leadTime: 0, shockwave: 5 }] },
    open: 4.5, closed: "BOUNCED", opened: "SPEECHLESS",
    hints: ["Nothing gets through that belly. But he does like to stick his tongue out at people.", "Roll out of the way of his tongue. It sticks to the floor. Then cut it, love. I'll look away."],
  },
  committee: {
    enemy: {
      ...NOTHING, health: 420, speed: 3.2,
      attacks: [
        { ...MELEE, name: "sweep", to: 4.2, windup: 1, active: 0.2, recovery: 0.8, cooldown: 0.7, damage: 20, lungeSpeed: 7, reach: 3, arc: 170, leadTime: 0.2 },
        { ...PURPLE, name: "slam", to: 5, windup: 1.15, active: 0.1, recovery: 1.4, cooldown: 0.8, damage: 26, lungeSpeed: 0, reach: 0, arc: 0, leadTime: 0, shockwave: 5.5 },
        { name: "volley", from: 5.5, to: 30, windup: 1, active: 0.1, recovery: 0.8, cooldown: 1.4, damage: 9, canParry: true, lungeSpeed: 0, reach: 0, arc: 0, leadTime: 0, boltSpeed: 15, bolts: 3, spread: 9 },
      ],
    },
    open: 6, closed: "OVERRULED", opened: "NO QUORUM",
    hints: ["They can't do a thing without a majority. You can't either. Five heads, though. That's a lot of people to keep awake.", "Shoot the heads, one after the other, until three of them nod off. Parrying their big swing puts two to sleep."],
  },
};

/** What only one of them needs. */
export const KEVINS = { stand: 6, waitAtMost: 7, rest: 0.9, panic: 1.35 };
export const GARY = {
  receipts: 5,
  /** He spins after this long, even without a single receipt. */
  patience: 10,
  /** Speed of the spin, and how much each receipt adds to it and to the damage. */
  speed: 7.5, faster: 0.7, harder: 2, homing: 1.1,
  /** This long before he arrives, his eyes flash and it ticks: now. */
  cue: 0.4,
};
export const TINY = { ground: 4.5, rise: 0.9, hover: 2.8, shadow: 1.1, height: 3.3, keep: 6.5, shots: 4, diveSpeed: 26, rest: 1.1 };
export const EMPLOYEE = { light: 4, dark: 13, lamps: 3, lampsLate: 5, ring: 6, drift: 0.16, biteEvery: 5.2, lampSize: 0.55,
  /** He bites harder when you've just broken one of his lamps, and hangs up another. */
  wrong: 6, again: 1.6 };
export const TOAD = { every: 5.5, reach: 9, width: 0.6, stuck: 1.9, pull: 15, back: 6, belch: 0.9, appetite: 5.5 };
export const COMMITTEE = { shots: 3, sleep: 10, sleepLate: 8, majority: 3, headSize: 0.3 };
