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
  heavy: { name: "heavy", windup: 0.35, active: 0.12, recovery: 0.55, damage: 20, reach: 2.6, arc: 140, lunge: 0.6, knockback: 8, staggers: true, hitStop: 0.1, shake: 0.4 } as SwingData,
  /** The next hit can be queued during this last part of the recovery. */
  comboWindow: 0.6,
  /** Seconds after a hit lands before the combo starts over. */
  comboReset: 0.5,
  /** Soft-target assist: how far and how wide to look for an enemy, and the longest lunge to reach it. */
  assist: { range: 6, halfAngle: 45, maxLunge: 2.5, stopDistance: 1.3, turnTime: 0.1 },
};

export const BLASTER = {
  shotsPerSecond: 6,
  damage: 5,
  boltSpeed: 60,
  range: 80,
  knockback: 0.6,
  /** Random spread in degrees. */
  spread: { standing: 0, moving: 1.5, airborne: 3 },
  heat: {
    perShot: 0.12,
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
  throwSpeed: 24,
  throwRange: 18,
  /** Pull: how long, how wide, and how fast enemies slide in. */
  duration: 2,
  radius: 6,
  pullSpeed: 7,
  cratePull: 260,
  /** The pop at the end. */
  popRadius: 4,
  popDamage: 25,
  popKnockback: 10,
  hitStop: 0.08,
  shake: 0.6,
};

export type EnemyKind = "dummy" | "rusher" | "drone";

export interface EnemyData {
  name: string;
  health: number;
  radius: number;
  height: number;
  /** Floats this high above the ground; 0 walks. */
  hover: number;
  speed: number;
  /** Notices the hero within this distance (or as soon as it's hurt). */
  noticeRange: number;
  attack: {
    /** Tries to stay between these distances from the hero, and attacks from within the far one. */
    minRange: number;
    maxRange: number;
    /** Warning time before the attack: this is what the player reads and dodges. */
    windup: number;
    active: number;
    recovery: number;
    /** Rest between attacks. */
    cooldown: number;
    damage: number;
    /** Melee: speed of the leap, reach, and how many seconds ahead of a moving hero it aims. */
    lungeSpeed: number;
    reach: number;
    leadTime: number;
    /** Ranged: speed of the bolt (0 = melee). */
    boltSpeed: number;
  } | null;
  staggerTime: number;
  /** Bonus XP for the style that lands the final hit. */
  killXp: number;
}

export const ENEMIES: Record<EnemyKind, EnemyData> = {
  dummy: {
    name: "Training dummy", health: 100, radius: 0.45, height: 1.8, hover: 0, speed: 0, noticeRange: 0,
    attack: null, staggerTime: 0, killXp: 0,
  },
  rusher: {
    name: "Rusher bot", health: 50, radius: 0.45, height: 1.5, hover: 0, speed: 5.8, noticeRange: 30,
    attack: { minRange: 0, maxRange: 2.6, windup: 0.5, active: 0.18, recovery: 0.7, cooldown: 0.6, damage: 15, lungeSpeed: 10, reach: 1.5, leadTime: 0.3, boltSpeed: 0 },
    staggerTime: 0.6, killXp: 10,
  },
  drone: {
    name: "Hover drone", health: 25, radius: 0.45, height: 0.9, hover: 1.7, speed: 4, noticeRange: 35,
    attack: { minRange: 7, maxRange: 13, windup: 0.6, active: 0.05, recovery: 0.4, cooldown: 1.6, damage: 8, lungeSpeed: 0, reach: 0, leadTime: 0, boltSpeed: 16 },
    staggerTime: 0.7, killXp: 10,
  },
};

/** At most this many Rushers attack at the same time; the rest circle and wait their turn. */
export const MELEE_ATTACKERS_AT_ONCE = 2;

/** Each wave is a list of enemies. After the last one, waves keep growing. */
export const WAVES: EnemyKind[][] = [
  ["rusher", "rusher"],
  ["rusher", "rusher", "rusher"],
  ["rusher", "rusher", "drone"],
  ["rusher", "rusher", "rusher", "drone", "drone"],
];

/** Fable-style XP: every point of damage earns this much XP for the style that dealt it. */
export const XP = { perDamage: 1, perCatch: 5, barSize: 100 };
