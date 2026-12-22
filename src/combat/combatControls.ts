// ─────────────────────────────────────────────────────────────────────────────
// COMBAT CONTROLS — turns button presses into combat decisions (issue #3).
//
// This is a small "state machine": the hero is always in exactly one stance,
// and the stance decides what the attack button means.
//
//   READY  tap attack = light blade · hold, then release = heavy blade
//   AIM    attack = blaster trigger (hold to keep firing)
//
// It only decides *what* the player asked for. The blade (#4), blaster (#5)
// and Gravity Well (#7) will decide what actually happens.
// ─────────────────────────────────────────────────────────────────────────────

import type { Input } from "../core/input";

export type Stance = "ready" | "aim";
export type Attack = "bladeLight" | "bladeHeavy" | "blaster";

export interface CombatIntent {
  /** The attack asked for on this tick. "blaster" repeats every tick the trigger is held. */
  attack: Attack | null;
  /** True on the tick the first power (Gravity Well) was asked for. */
  power1: boolean;
}

export interface CombatControlsOptions {
  /** Seconds the attack button must be held for a heavy attack. */
  heavyChargeTime: number;
}

export class CombatControls {
  stance: Stance = "ready";

  private attackHeld = false;
  // Presses are remembered until the next tick, because on a fast screen some
  // frames run no tick at all and a quick click would otherwise be missed.
  private attackPressed = false;
  private powerPressed = false;
  /** Seconds the current blade press has been held, or null if there isn't one. */
  private charge: number | null = null;

  constructor(private readonly options: CombatControlsOptions) {}

  /** True once the held blade attack will come out as a heavy. */
  get heavyReady(): boolean {
    return this.charge !== null && this.charge >= this.options.heavyChargeTime;
  }

  /** Read the player's buttons. Call once per frame, before the ticks. */
  handleInput(input: Pick<Input, "isHeld" | "wasPressed" | "interrupted">): void {
    if (input.interrupted) {
      // Esc or switching windows lets go of every button. That isn't the player
      // releasing a charged heavy, so cancel instead of attacking.
      this.attackPressed = this.powerPressed = false;
      this.charge = null;
    }
    this.stance = input.isHeld("aim") ? "aim" : "ready";
    this.attackHeld = input.isHeld("attack");
    if (input.wasPressed("attack")) this.attackPressed = true;
    if (input.wasPressed("power1")) this.powerPressed = true;
  }

  /** Decide what happens on this gameplay tick. */
  tick(dt: number): CombatIntent {
    const pressed = this.attackPressed;
    const power1 = this.powerPressed;
    this.attackPressed = this.powerPressed = false;

    if (this.stance === "aim") {
      this.charge = null; // raising the blaster cancels a blade charge
      return { attack: pressed || this.attackHeld ? "blaster" : null, power1 };
    }

    // A blade attack needs a *new* press, so lowering the blaster with the
    // trigger still held doesn't turn into a sword swing.
    if (pressed) this.charge = 0;
    if (this.charge === null) return { attack: null, power1 };
    if (this.attackHeld) {
      this.charge += dt;
      return { attack: null, power1 };
    }

    // Released: how long it was held decides light or heavy.
    const attack: Attack = this.heavyReady ? "bladeHeavy" : "bladeLight";
    this.charge = null;
    return { attack, power1 };
  }
}
