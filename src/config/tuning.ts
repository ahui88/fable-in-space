// ─────────────────────────────────────────────────────────────────────────────
// TUNING — every "feel" number in one place.
//
// This is deliberately data, not logic. Change a value, save, and the dev
// server hot-reloads so you can feel the difference immediately. Later these
// move into JSON files so balance can be tuned without touching code.
// ─────────────────────────────────────────────────────────────────────────────

export const TUNING = {
  loop: {
    /** Gameplay ticks per second. Every timing (combos, dodges, cooldowns) is measured in these. */
    tickRate: 60,
    /** Spiral-of-death guard: never run more than this many ticks in one frame. */
    maxTicksPerFrame: 5,
  },

  hero: {
    /** Capsule size in meters (roughly a human). */
    height: 1.8,
    radius: 0.35,

    /** Movement speeds in meters per second. */
    walkSpeed: 5.0,
    sprintSpeed: 9.0,
    /** Speed in any direction while aiming (60% of walking). */
    aimSpeed: 3.0,

    /** How quickly the hero reaches target speed on the ground (higher = snappier). */
    groundAcceleration: 14,
    /** How much steering you have mid-air (0 = none, same as ground = full). */
    airAcceleration: 3,

    /**
     * Initial upward speed of a jump, m/s. Jump height = jumpSpeed² / (2 × gravity):
     * 6.0 → 1.0 m (felt too small), 7.2 → ~1.45 m. Games use heights well above real
     * human jumps (~0.5 m) because it *feels* right with a third-person camera.
     */
    jumpSpeed: 7.2,

    /**
     * After jumping, ignore "touching the ground" for this long (seconds).
     * The physics controller counts anything within ~10 cm as ground contact,
     * which otherwise cancels the jump on the very next small step.
     */
    jumpGroundIgnoreTime: 0.15,

    /** Coyote time: seconds after running off a ledge during which you can still jump (0 = off). */
    coyoteTime: 0.1,

    /** Jump buffer: a jump pressed up to this many seconds before landing fires on landing (0 = off). */
    jumpBufferTime: 0.1,

    /** How fast the hero's body turns to face the movement direction (radians/sec-ish). */
    turnSpeed: 12,
    /** Same, but for turning to face the crosshair while aiming (snappier). */
    aimTurnSpeed: 25,

    /** Tallest ledge the hero walks up without jumping (stairs). */
    maxStepHeight: 0.45,
  },

  world: {
    /** Gravity in m/s². Earth is 9.81 — lower feels floaty and "low-gravity planet". */
    gravity: 18,
    /** Respawn if the hero falls below this height. */
    killPlaneY: -30,
  },

  camera: {
    /** Distance behind the hero. */
    distance: 5.2,
    /** Over-the-shoulder offset to the right (meters). Leaves the center clear for aiming. */
    shoulderOffset: 0.85,
    /** Height of the point the camera orbits around, above the hero's feet. */
    pivotHeight: 1.55,
    /** Mouse sensitivity (radians per pixel of mouse movement). */
    mouseSensitivity: 0.0022,
    /** Pitch limits in radians (negative = look up). */
    minPitch: -0.9,
    maxPitch: 1.1,
    /** Camera follow smoothing (higher = tighter). */
    followSharpness: 18,
    /** Field of view in radians (~0.9 ≈ 52°). */
    fov: 0.95,
    /** Extra FOV while sprinting, for a sense of speed. */
    sprintFovBoost: 0.08,

    /** The camera while aiming. It blends between the values above and these. */
    aim: {
      distance: 2.6,
      shoulderOffset: 0.65,
      fov: 0.75,
      /** Mouse speed multiplier, for finer aim. */
      sensitivityScale: 0.7,
      /** Seconds to zoom in and back out. */
      blendInTime: 0.12,
      blendOutTime: 0.15,
    },
  },

  combat: {
    /** Hold the attack button at least this long (seconds) for a heavy blade attack. */
    heavyChargeTime: 0.35,
  },
} as const;
