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
// This file only decides what the player MEANT. The blade, blaster and Gravity
// Well read these intentions and act on them (combat/heroFighter.ts).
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
  power2Pressed?: boolean;
  /** The power is armed: the outline on the ground is showing. */
  placing?: boolean;
}

/** What the player wants on this tick. */
export interface CombatIntent {
  stance: Stance;
  /** Swing a light blade attack now. */
  lightAttack: boolean;
  /** That same press is still held down: the blade flows into the heavy. */
  bladeHeld: boolean;
  /** The trigger is down. True on every tick it's held; the blaster sets its own fire rate. */
  firing: boolean;
  /** Arm the first power now (or put it away). */
  power1: boolean;
  /** Call the interns. */
  power2: boolean;
  /** Cast the armed power here. */
  cast: boolean;
  /** Raising the blaster puts an armed power away. */
  putAway: boolean;
}

export class CombatInput {
  /** True from a blade press until the button is let go. */
  private bladePress = false;
  private wasAiming = false;
  /** That click cast a power. Until the button is let go, it does nothing else. */
  private spent = false;

  /** Call once per gameplay tick. */
  tick(buttons: CombatButtons): CombatIntent {
    // If you click and let go of aim within the same tick, the click was a shot.
    const lastShot = this.wasAiming && buttons.attackPressed;
    const raises = buttons.aimHeld && !this.wasAiming;
    this.wasAiming = buttons.aimHeld;

    const intent: CombatIntent = {
      stance: buttons.aimHeld || lastShot ? "aim" : "ready",
      lightAttack: false,
      bladeHeld: false,
      firing: false,
      power1: buttons.power1Pressed,
      power2: buttons.power2Pressed ?? false,
      cast: false,
      putAway: raises,
    };

    // An armed power comes first: the attack button means "here", nothing else.
    if (buttons.placing && !raises) {
      intent.stance = buttons.aimHeld ? "aim" : "ready";
      intent.cast = buttons.attackPressed;
      this.spent ||= buttons.attackPressed;
      this.bladePress = false;
      return intent;
    }
    this.spent &&= buttons.attackHeld && !buttons.attackPressed;
    if (this.spent) return intent;

    if (intent.stance === "aim") {
      // A very quick click can go down and up between two ticks; it should still fire.
      intent.firing = buttons.attackHeld || buttons.attackPressed;
      this.bladePress = false; // raising the blaster drops any heavy in progress
      return intent;
    }

    // Swing right away, on the press. Waiting to see whether it's a tap or a
    // hold would make every single swing feel late.
    intent.lightAttack = buttons.attackPressed;
    this.bladePress = buttons.attackHeld && (this.bladePress || buttons.attackPressed);
    intent.bladeHeld = this.bladePress;
    return intent;
  }

  /** Forget any hold in progress (respawn). */
  reset(): void {
    this.bladePress = false;
    this.wasAiming = false;
    this.spent = false;
  }
}
