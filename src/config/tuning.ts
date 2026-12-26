// ─────────────────────────────────────────────────────────────────────────────
// TUNING — every "feel" number in one place.
//
// This is deliberately data, not logic. Change a value, save, and the dev
// server hot-reloads so you can feel the difference immediately. Weapons,
// enemies and waves have their own file: combatData.ts.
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

    /** Movement speed while aiming, m/s (60% of walking). No sprinting while aiming. */
    aimMoveSpeed: 3.0,
    /** How fast the body turns to face the crosshair while aiming (snappier than turnSpeed). */
    aimTurnSpeed: 30,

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
    /** Going down stairs, the camera looks this far down by itself (radians), and this quickly. */
    downstairsPitch: 0.45,
    downstairsSpeed: 3.5,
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
    /** Strongest shake, in radians, and how much of it fades per second (1 = all). */
    shakeAngle: 0.05,
    shakeFade: 2.2,

    /** Aim stance: closer, tighter and zoomed in (~1.3x), with a slower mouse for finer aim. */
    aim: {
      distance: 2.6,
      shoulderOffset: 0.65,
      fov: 0.75,
      sensitivityMultiplier: 0.7,
      /** Seconds to blend into and out of the aim camera. */
      blendInTime: 0.12,
      blendOutTime: 0.15,
    },
  },

  /** Phones and tablets. */
  touch: {
    /** One pixel of thumb turns the camera like this many pixels of mouse. */
    lookSpeed: 2.6,
    /** Slower while the crosshair is on an enemy, so it sticks a little. Mouse players don't get this. */
    onEnemy: 0.5,
    /** Tapping AIM turns the camera to the nearest enemy within this many meters and degrees, for this long. */
    snap: { range: 25, angle: 60, seconds: 0.4 },
    /** Pixels a finger on a button must move before it also turns the camera. */
    dragStart: 8,
    stick: {
      radius: 52,
      deadZone: 0.18,
      sprintAt: 1.35,
      /** The stick appears in this part of the screen, from the left. */
      zone: 0.42,
    },
    /** Pixels drawn per screen point, sharpest first. Below minFps we take the next one. */
    quality: { sharpness: [1.5, 1.2, 1, 0.75], minFps: 42, checkSeconds: 3 },
  },
} as const;
