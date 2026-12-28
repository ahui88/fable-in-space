// ─────────────────────────────────────────────────────────────────────────────
// COMBAT DATA — every weapon, enemy and wave, as plain numbers.
//
// Change a value, save, and the fight changes. No code needed.
// Units: meters, seconds, hit points (HP), degrees for angles.
// The reasons behind the numbers are in docs/design/combat-systems-spec.md.
// ─────────────────────────────────────────────────────────────────────────────

export interface SwingData {
  name: string;
  /** Wind-up before the hit, time the blade can hit, and time to recover after. */
  windup: number;
  active: number;
  recovery: number;
  damage: number;
  /** How far the blade reaches from the hero's center, and how wide it sweeps. */
  reach: number;
  arc: number;
  /** Step forward when there is no target to close in on. */
  lunge: number;
  /** Speed the target is pushed away at, m/s. */
  knockback: number;
  /** Interrupts whatever the enemy is doing. */
  staggers: boolean;
  /** Gets through a raised shield. */
  breaksShield?: boolean;
  /** Freeze on impact, and camera shake from 0 to 1. */
  hitStop: number;
  shake: number;
}

export const HERO_COMBAT = {
  maxHealth: 100,
  /** Health comes back once you haven't been hurt for a while. */
  regenDelay: 5,
  regenPerSecond: 10,
  /** Knocked out: seconds before waking up on the spawn pad, and seconds of safety after. */
  knockoutTime: 2.5,
  wakeUpSafeTime: 1.5,

  /** An attack or dodge pressed slightly too early still happens within this time. */
  bufferTime: 0.15,
  /** A little longer for the dodge, to outlast a light swing's windup and hit (0.18 s). */
  dodgeBufferTime: 0.2,

  dodge: { distance: 4, duration: 0.35, safeFrom: 0.05, safeUntil: 0.3, cooldown: 0.5 },
} as const;

export const BLADE = {
  combo: [
    { name: "light 1", windup: 0.1, active: 0.08, recovery: 0.22, damage: 10, reach: 2.2, arc: 100, lunge: 0.6, knockback: 1.5, staggers: false, hitStop: 0.04, shake: 0.12 },
    { name: "light 2", windup: 0.1, active: 0.08, recovery: 0.22, damage: 10, reach: 2.2, arc: 100, lunge: 0.6, knockback: 1.5, staggers: false, hitStop: 0.04, shake: 0.12 },
    { name: "finisher", windup: 0.18, active: 0.1, recovery: 0.4, damage: 20, reach: 2.4, arc: 160, lunge: 0.9, knockback: 4, staggers: true, hitStop: 0.08, shake: 0.3 },
  ] as SwingData[],
  heavy: { name: "heavy", windup: 0.35, active: 0.12, recovery: 0.55, damage: 20, reach: 2.6, arc: 140, lunge: 0.6, knockback: 8, staggers: true, breaksShield: true, hitStop: 0.1, shake: 0.4 } as SwingData,
  /** The next hit can be queued during this last part of the recovery. */
  comboWindow: 0.6,
  /** Seconds after a hit lands before the combo starts over. */
  comboReset: 0.5,
  /** Soft-target assist: how far and how wide to look for an enemy, and the longest lunge to reach it. */
  assist: { range: 6, halfAngle: 45, maxLunge: 2.5, stopDistance: 1.3, turnTime: 0.1 },
};

/** What every blaster shares. What makes one different is in gunData.ts. */
export const BLASTER = {
  range: 80,
  knockback: 0.6,
  /** Random spread in degrees. */
  spread: { standing: 0, moving: 1.5, airborne: 3 },
  heat: {
    coolPerSecond: 0.6,
    coolDelay: 0.3,
    /** Overheated: can't fire for this long, while the heat ticks down from 100% to this level. */
    overheatTime: 1.5,
    heatAfterOverheat: 0.6,
    warnAt: 0.75,
  },
};

export const GRAVITY_WELL = {
  cooldown: 10,
  /** How far from the hero it can be placed. */
  castRange: 12,
  /** From the hand to the ground. */
  flightTime: 0.3,
  /** Pull: how long, how wide, and how fast enemies are dragged in. */
  duration: 2,
  radius: 6,
  pullSpeed: 7,
  cratePull: 260,
  /** Once inside, they circle: how far from the middle, how high their feet, and how fast (radians per second). */
  orbit: { radius: 1.8, height: 0.9, bob: 0.25, spin: 2.6 },
  /** The pop at the end. */
  popRadius: 4,
  popDamage: 25,
  popKnockback: 10,
  /** The geyser also throws them up, in m/s. */
  popLift: 6,
  hitStop: 0.08,
  shake: 0.6,
};

/** Parry: a short guard that turns an attack around. Too early or too late and you stand there. */
export const PARRY = {
  /** An attack that lands within this time after the press is parried. */
  window: 0.2,
  /** Missed: can't do anything for this long. */
  missTime: 0.4,
  /** It works on attacks from this wide in front. The hero turns to the nearest attacker by himself. */
  arc: 220,
  /** Safe for a moment after a parry, so a second attacker can't punish it. */
  safeTime: 0.3,
  hitStop: 0.1,
  shake: 0.25,
  /** A parried bolt flies back at whoever fired it. */
  returned: { damage: 25, speed: 2 },
};

export type EnemyKind = "dummy" | "rusher" | "drone" | "shield" | "boss" | "chair";

export interface AttackData {
  name: string;
  /** Used when the hero is between these distances. */
  from: number;
  to: number;
  /** Warning time before the attack: this is what the player reads and reacts to. */
  windup: number;
  active: number;
  recovery: number;
  /** Rest after this attack. */
  cooldown: number;
  damage: number;
  /** False: the eye turns purple, and only getting out of the way helps. */
  canParry: boolean;
  /** Melee: speed of the leap, reach and width of the hit, and how many seconds ahead of a moving hero it aims. */
  lungeSpeed: number;
  reach: number;
  arc: number;
  leadTime: number;
  /** Doesn't stop at the hero but runs on, until it's over or a wall ends it. Seconds stunned by that wall. */
  wallStun?: number;
  /** A shock wave this wide around the enemy instead of a hit in front. Jumping clears it. */
  shockwave?: number;
  /** Ranged: speed of the bolts (0 = melee), how many, and the angle between them. */
  boltSpeed: number;
  bolts?: number;
  spread?: number;
  /** Only in the second phase. */
  phaseTwo?: boolean;
}

export interface EnemyData {
  name: string;
  health: number;
  radius: number;
  height: number;
  /** Floats this high above the ground; 0 walks. */
  hover: number;
  speed: number;
  /** Fastest turn in radians per second. A slow one can be flanked. */
  turnSpeed: number;
  /** Notices the hero within this distance (or as soon as it's hurt). */
  noticeRange: number;
  /** Backs off when closer than the first, comes closer when farther than the second. */
  keepBetween: [number, number];
  attacks: AttackData[];
  staggerTime: number;
  /** Stagger after a parry. */
  parriedTime: number;
  /** Bonus XP for the style that lands the final hit. */
  killXp: number;
  /** Blocks everything from this wide in front (degrees), except while attacking, recovering or staggered. A heavy breaks through, and so do this many bolts in a row. */
  shield?: { arc: number; brokenTime: number; bolts: number; recoverTime: number };
  /** Too big to stagger, push or pull. Only a parry or a wall stops it. */
  heavyweight?: boolean;
  /** At this much health: a pause to change tactics, then faster warnings, new attacks and helpers. */
  phaseTwo?: { at: number; pause: number; pace: number; helpers: EnemyKind[] };
}

const MELEE = { from: 0, canParry: true, leadTime: 0.3, boltSpeed: 0 };

export const ENEMIES: Record<EnemyKind, EnemyData> = {
  dummy: {
    name: "Training dummy", health: 100, radius: 0.45, height: 1.8, hover: 0, speed: 0, turnSpeed: 0, noticeRange: 0, keepBetween: [0, 0],
    attacks: [], staggerTime: 0, parriedTime: 0, killXp: 0,
  },
  rusher: {
    name: "Rusher bot", health: 50, radius: 0.45, height: 1.5, hover: 0, speed: 5.8, turnSpeed: 30, noticeRange: 30, keepBetween: [0, 2.6],
    attacks: [{ ...MELEE, name: "leap", to: 2.6, windup: 0.5, active: 0.18, recovery: 0.7, cooldown: 0.6, damage: 15, lungeSpeed: 10, reach: 1.5, arc: 110 }],
    staggerTime: 0.6, parriedTime: 1.5, killXp: 10,
  },
  drone: {
    name: "Hover drone", health: 25, radius: 0.45, height: 0.9, hover: 1.7, speed: 4, turnSpeed: 30, noticeRange: 35, keepBetween: [7, 13],
    attacks: [{ name: "shot", from: 0, to: 13, windup: 0.6, active: 0.05, recovery: 0.4, cooldown: 1.6, damage: 8, canParry: true, lungeSpeed: 0, reach: 0, arc: 0, leadTime: 0, boltSpeed: 16 }],
    staggerTime: 0.7, parriedTime: 0.7, killXp: 10,
  },
  shield: {
    name: "Compliance officer", health: 60, radius: 0.5, height: 1.8, hover: 0, speed: 3.6, turnSpeed: 1.9, noticeRange: 30, keepBetween: [0, 2.2],
    attacks: [{ ...MELEE, name: "bash", to: 2.4, windup: 0.65, active: 0.2, recovery: 1.1, cooldown: 0.9, damage: 18, lungeSpeed: 7, reach: 1.7, arc: 100, leadTime: 0.1 }],
    staggerTime: 1, parriedTime: 2, killXp: 20,
    shield: { arc: 150, brokenTime: 1.3, bolts: 8, recoverTime: 3 },
  },
  boss: {
    name: "The Regional Manager", health: 450, radius: 0.9, height: 2.9, hover: 0, speed: 3.4, turnSpeed: 3, noticeRange: 60, keepBetween: [0, 3.2],
    attacks: [
      { ...MELEE, name: "sweep", to: 4.2, windup: 0.7, active: 0.2, recovery: 0.8, cooldown: 0.5, damage: 20, lungeSpeed: 7, reach: 3, arc: 170, leadTime: 0.2 },
      { ...MELEE, name: "slam", to: 5, windup: 1, active: 0.1, recovery: 1.3, cooldown: 0.6, damage: 30, canParry: false, lungeSpeed: 0, reach: 0, arc: 0, leadTime: 0, shockwave: 5.5 },
      { name: "volley", from: 6, to: 30, windup: 0.8, active: 0.1, recovery: 0.6, cooldown: 1.2, damage: 10, canParry: true, lungeSpeed: 0, reach: 0, arc: 0, leadTime: 0, boltSpeed: 15, bolts: 3, spread: 9 },
      { ...MELEE, name: "charge", from: 5, to: 18, windup: 0.9, active: 0.9, recovery: 0.8, cooldown: 0.8, damage: 25, canParry: false, lungeSpeed: 16, reach: 1.4, arc: 140, leadTime: 0.4, wallStun: 2, phaseTwo: true },
    ],
    staggerTime: 0.6, parriedTime: 1.8, killXp: 100, heavyweight: true,
    phaseTwo: { at: 0.5, pause: 1.8, pace: 0.8, helpers: ["drone", "drone"] },
  },
  // The last one. It rolls, so it charges from the start, and its memos come in bundles.
  chair: {
    name: "The Chair", health: 560, radius: 0.95, height: 3, hover: 0, speed: 4.2, turnSpeed: 3.2, noticeRange: 60, keepBetween: [0, 3.4],
    attacks: [
      { ...MELEE, name: "sweep", to: 4.4, windup: 0.65, active: 0.2, recovery: 0.75, cooldown: 0.45, damage: 20, lungeSpeed: 8, reach: 3.1, arc: 190, leadTime: 0.2 },
      { ...MELEE, name: "slam", to: 5.5, windup: 0.95, active: 0.1, recovery: 1.2, cooldown: 0.6, damage: 28, canParry: false, lungeSpeed: 0, reach: 0, arc: 0, leadTime: 0, shockwave: 6.2 },
      { ...MELEE, name: "charge", from: 5, to: 20, windup: 0.85, active: 1, recovery: 0.8, cooldown: 0.8, damage: 24, canParry: false, lungeSpeed: 17, reach: 1.5, arc: 140, leadTime: 0.4, wallStun: 2.4 },
      { name: "volley", from: 6, to: 30, windup: 0.75, active: 0.1, recovery: 0.6, cooldown: 1.1, damage: 9, canParry: true, lungeSpeed: 0, reach: 0, arc: 0, leadTime: 0, boltSpeed: 15, bolts: 5, spread: 11, phaseTwo: true },
    ],
    staggerTime: 0.6, parriedTime: 1.8, killXp: 150, heavyweight: true,
    phaseTwo: { at: 0.5, pause: 1.8, pace: 0.78, helpers: ["rusher", "drone"] },
  },
};

/** At most this many walkers attack at the same time; the rest circle and wait their turn. The boss doesn't wait. */
export const MELEE_ATTACKERS_AT_ONCE = 2;
/** The same for drones: seven shots at once would be no fight, but a firing squad. */
export const SHOOTERS_AT_ONCE = 3;

/** Each wave is a list of enemies. After the last one, waves keep growing, and every sixth is a boss again. */
export const WAVES: EnemyKind[][] = [
  ["rusher", "rusher"],
  ["rusher", "rusher", "rusher"],
  ["rusher", "rusher", "drone"],
  ["shield", "rusher"],
  ["shield", "rusher", "rusher", "drone", "drone"],
  ["boss"],
];
export const ENDLESS_WAVE: EnemyKind[] = ["rusher", "rusher", "rusher", "shield", "drone", "drone"];

/** Fable-style XP: every point of damage earns this much XP for the style that dealt it. */
export const XP = { perDamage: 1, perCatch: 10, perParry: 10 };
