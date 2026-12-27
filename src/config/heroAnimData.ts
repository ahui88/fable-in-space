// ─────────────────────────────────────────────────────────────────────────────
// HERO ANIMATION DATA — which moment of which clip belongs to which moment of a move.
//
// The fight decides the timing, the animation follows. For every swing we say which
// part of the clip is the windup, the hit and the recovery. The game then stretches
// or squeezes each part to fit combatData.ts, so changing a windup there never
// makes the blade miss its hit.
//
// Clip moments are in seconds. They were measured. Damage lands on the first tick of a
// hit, so that is where the tip of the blade passes in front of the hero.
// ─────────────────────────────────────────────────────────────────────────────

export type Clip = "Idle" | "Walk" | "Run" | "Sprint" | "JumpStart" | "JumpLoop" | "JumpLand" | "Slash1" | "Slash2" | "Slash3" | "Heavy" | "Aim" | "Shoot" | "Dodge" | "Cast" | "Hurt" | "Death" | "Block" | "Stand" | EmoteClip;
export type EmoteClip = "Nod" | "Dance" | "Zombie" | "Punch" | "Sit";

export interface SwingClip {
  clip: Clip;
  /** Clip seconds where the windup starts, the hit starts, the hit ends and the recovery ends. */
  marks: readonly [number, number, number, number];
}

/** By the swing's name in combatData.ts. */
export const SWING_CLIPS: Record<string, SwingClip> = {
  "light 1": { clip: "Slash1", marks: [0.13, 0.272, 0.345, 0.43] },
  "light 2": { clip: "Slash2", marks: [0.13, 0.273, 0.345, 0.53] },
  finisher: { clip: "Slash3", marks: [0.46, 0.708, 0.8, 1.2] },
  heavy: { clip: "Heavy", marks: [0.13, 0.493, 0.63, 0.82] },
};

export const HERO_ANIM = {
  /** The middle of a long dive roll: from the dive to back on the feet. */
  roll: [0.47, 1.0],
  /** Played in reverse it has to go all the way back to standing. */
  rollBack: [1.0, 0.1],
  /** Falling with the blade raised, then driving it into the ground. */
  plunge: { clip: "Heavy" as Clip, fall: 2.5, hit: 2.7, hitTime: 0.07, end: 3.1 },
  /** Parry: the blade snaps up. After a miss it sinks again, starting at `lower`. After a parry it stays up for a moment. */
  parry: { up: 0.13, lower: 0.63, parriedTime: 0.25 },
  /** Jump: where the takeoff starts, and the pose of someone who just walked off a ledge. */
  jump: { from: 0.07, ledge: 0.4 },
  /** Landing: the part of the clip we use, how long it takes, how strongly it shows, and the shortest fall that gets one. */
  land: { from: 0.12, to: 0.62, seconds: 0.35, standing: 0.85, moving: 0.3, minAirTime: 0.3 },
  /** Bumps shorter than this (stairs, seams in the floor) aren't a fall. */
  airGrace: 0.1,

  /** Speeds in m/s at which each gait is fully used, and meters covered by one full cycle (two steps), measured from the planted foot. */
  gaits: [
    { clip: "Walk" as Clip, speed: 1.3, stride: 1.34 },
    { clip: "Run" as Clip, speed: 4.2, stride: 5.7 },
    { clip: "Sprint" as Clip, speed: 9, stride: 6 },
  ],
  /** Seconds the power and being hurt take over the upper body. */
  castTime: 0.42,
  hurtTime: 0.3,

  /** Seconds to blend into a new move. Quick moves need quick blends, or the start gets lost. */
  blend: { swing: 0.05, roll: 0.05, plunge: 0.06, slam: 0.03, parry: 0.05, down: 0.1, air: 0.09, move: 0.16, upper: 0.09 },

  /** The sword. Seconds it takes to unfold when a fight starts, when an attack can't wait, and to fold up. */
  sword: {
    unfold: 0.42,
    unfoldNow: 0.07,
    fold: 0.6,
    /** Seconds from hip to hand and back, and the same in a hurry (attacking, or raising the blaster). */
    draw: 0.2,
    drawNow: 0.05,
    putAway: 0.22,
    stowNow: 0.08,
    /** How hot the edge is while ready. 1 = in a swing. */
    readyHeat: 0.45,
    /** In a swing the plates spread out along the wire: extra meters in every gap. */
    spread: 0.012,
  },
  /** Seconds the light behind the blade stays, and how late in the windup it starts. */
  trail: { seconds: 0.1, fromWindup: 0.75 },
};
