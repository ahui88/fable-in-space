// ─────────────────────────────────────────────────────────────────────────────
// COMBAT INPUT — turns buttons into combat intentions (issue #3).
//
// The left mouse button means different things at different times: swing the
// blade, or fire the blaster. What decides is the hero's STANCE:
//
//      ┌─────────┐  hold right mouse   ┌─────────┐
//      │  READY  │ ──────────────────► │   AIM   │
//      │ (blade) │ ◄────────────────── │(blaster)│
//      └─────────┘  let go             └─────────┘
//
// This is a "state machine": the hero is always in exactly one state, and
// each state has its own rules. It beats a pile of if-statements because
// impossible combinations (swinging and firing at once) can't happen.
//
// This file only decides what the player MEANT. The blade (#4), blaster (#5)
// and Gravity Well (#7) will read these intentions and act on them.
// No engine code in here, so it's easy to test.
// ─────────────────────────────────────────────────────────────────────────────

export type Stance = "ready" | "aim";

/** What the buttons are doing on this tick. */
export interface CombatButtons {
  /** The attack button went down since the last tick. */
  attackPressed: boolean;
  attackHeld: boolean;
  aimHeld: boolean;
  /** The first power's button went down since the last tick. */
  power1Pressed: boolean;
}

/** What the player wants on this tick. */
export interface CombatIntent {
  stance: Stance;
  /** Swing a light blade attack now. */
  lightAttack: boolean;
  /** The button stayed down after a light swing: flow into the heavy. True for one tick. */
  heavyAttack: boolean;
  /** The trigger is down. True on every tick it's held; the blaster sets its own fire rate. */
  firing: boolean;
  /** Use the first power now. */
  power1: boolean;
}

export interface CombatInputOptions {
  /** Seconds the attack button must stay down after a light swing starts to ask for a heavy. */
  heavyHoldTime: number;
}

/** Less time than this counts as zero (repeated addition leaves tiny rounding errors). */
const ALMOST_ZERO = 1e-9;

export class CombatInput {
  /** Seconds the blade press has been held, or null when no blade press is in progress. */
  private bladeHeldFor: number | null = null;
  private wasAiming = false;

  constructor(private readonly options: CombatInputOptions) {}

  /** Call once per gameplay tick. */
  tick(dt: number, buttons: CombatButtons): CombatIntent {
    // If you click and let go of aim within the same tick, the click was a shot.
    const lastShot = this.wasAiming && buttons.attackPressed;
    this.wasAiming = buttons.aimHeld;

    const intent: CombatIntent = {
      stance: buttons.aimHeld || lastShot ? "aim" : "ready",
      lightAttack: false,
      heavyAttack: false,
      firing: false,
      power1: buttons.power1Pressed,
    };

    if (intent.stance === "aim") {
      // A very quick click can go down and up between two ticks; it should still fire.
      intent.firing = buttons.attackHeld || buttons.attackPressed;
      this.bladeHeldFor = null; // raising the blaster drops any heavy in progress
      return intent;
    }

    if (buttons.attackPressed) {
      // Swing right away, on the press. Waiting to see whether it's a tap or a
      // hold would make every single swing feel late.
      intent.lightAttack = true;
      this.bladeHeldFor = 0;
    } else if (this.bladeHeldFor !== null) {
      this.bladeHeldFor += dt;
      if (buttons.attackHeld && this.bladeHeldFor >= this.options.heavyHoldTime - ALMOST_ZERO) {
        intent.heavyAttack = true;
        this.bladeHeldFor = null; // one heavy per hold
      }
    }
    if (!buttons.attackHeld) this.bladeHeldFor = null;

    return intent;
  }

  /** Forget any hold in progress (respawn). */
  reset(): void {
    this.bladeHeldFor = null;
    this.wasAiming = false;
  }
}
