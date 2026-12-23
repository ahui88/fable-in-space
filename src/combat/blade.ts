// ─────────────────────────────────────────────────────────────────────────────
// BLADE — the rhythm of the energy blade (issue #4). A state machine:
//
//   idle ─press─► windup ─► active ─► recovery ─► idle
//                   ▲          │          │
//                   │          │          └─ press late in the recovery: next hit
//                   │          └─ still holding after hit 1 or 2: heavy windup
//
//   windup    a warning you can read, before anything can be hurt
//   active    the few moments when the blade can hit
//   recovery  the price of attacking
//
// This file only keeps time. Who gets hit is decided in combatWorld.ts.
// ─────────────────────────────────────────────────────────────────────────────

import type { SwingData } from "../config/combatData";
import { ALMOST_ZERO, PressBuffer } from "./timers";

export type BladePhase = "idle" | "windup" | "active" | "recovery";

export interface BladeOptions {
  combo: SwingData[];
  heavy: SwingData;
  comboWindow: number;
  comboReset: number;
  bufferTime: number;
}

export interface BladeInput {
  /** The attack button went down in the Ready stance. */
  pressed: boolean;
  /** ...and that same press is still being held. */
  held: boolean;
  onGround: boolean;
  /** False while something else has priority (dodging, aiming, knocked out). */
  mayStart: boolean;
  /** Upgrade: the whole combo works in mid-air, once per jump. */
  airCombo?: boolean;
}

export class Blade {
  phase: BladePhase = "idle";
  /** The swing in progress, or the last one. */
  swing: SwingData;
  /** True on the tick a new swing begins. */
  started = false;
  /** Counts swings, so each enemy can be hit once per swing. */
  swingId = 0;

  private time = 0;
  private nextHit = 0;
  private sinceHit = Infinity;
  private queued = false;
  private airborneSwing = false;
  private airSwings = 0;
  private buffer: PressBuffer;

  constructor(private readonly o: BladeOptions) {
    this.swing = o.combo[0];
    this.buffer = new PressBuffer(o.bufferTime);
  }

  get isHeavy(): boolean {
    return this.swing === this.o.heavy;
  }

  get isBusy(): boolean {
    return this.phase !== "idle";
  }

  /** Progress through the current phase, 0 to 1. */
  get progress(): number {
    return this.isBusy ? Math.min(1, this.time / this.length()) : 0;
  }

  tick(dt: number, input: BladeInput): void {
    this.started = false;
    this.buffer.tick(dt, input.pressed);
    if (input.onGround) this.airSwings = 0;
    this.sinceHit += dt;

    if (this.phase === "idle") {
      if (this.sinceHit > this.o.comboReset) this.nextHit = 0;
      this.tryStart(input);
      return;
    }

    this.time += dt;

    // Letting go during the heavy's charge falls back to the light hit's recovery.
    if (this.phase === "windup" && this.isHeavy && !input.held) {
      this.swing = this.o.combo[Math.max(0, this.nextHit - 1)];
      this.enter("recovery");
      return;
    }

    if (this.phase === "recovery" && this.buffer.waiting && this.progress >= 1 - this.o.comboWindow) {
      this.queued = true;
      this.buffer.clear();
    }

    if (this.time < this.length() - ALMOST_ZERO) return;

    if (this.phase === "windup") {
      this.enter("active");
    } else if (this.phase === "active") {
      this.sinceHit = 0;
      const canCharge = !this.isHeavy && this.nextHit !== 0 && !this.airborneSwing;
      if (canCharge && input.held && input.onGround) {
        this.begin(this.o.heavy); // still holding: flow straight into the heavy
      } else {
        this.enter("recovery");
      }
    } else {
      if (this.isHeavy || (this.airborneSwing && !input.airCombo)) this.nextHit = 0;
      this.phase = "idle";
      if (this.queued && input.mayStart) this.buffer.tick(0, true); // use the queued press now
      this.queued = false;
      this.tryStart(input);
    }
  }

  /** Dodging cancels a recovery or a heavy's charge, but never a light windup or the hit itself. */
  cancelForDodge(): boolean {
    if (this.phase === "idle") return true;
    if (this.phase !== "recovery" && !(this.phase === "windup" && this.isHeavy)) return false;
    this.stop();
    return true;
  }

  /** Being hurt interrupts a windup. */
  interrupt(): void {
    if (this.phase === "windup") this.stop();
  }

  /** Forget everything (respawn, knocked out). */
  reset(): void {
    this.stop();
    this.buffer.clear();
    this.sinceHit = Infinity;
  }

  private stop(): void {
    this.phase = "idle";
    this.nextHit = 0;
    this.queued = false;
  }

  private tryStart(input: BladeInput): void {
    if (!input.mayStart || !this.buffer.waiting) return;
    if (!input.onGround) {
      // One slash per jump, or with the upgrade as many as a full combo.
      if (this.airSwings >= (input.airCombo ? this.o.combo.length : 1)) return;
      this.airSwings++;
      if (!input.airCombo) this.nextHit = 0;
    }
    this.airborneSwing = !input.onGround;
    this.buffer.clear();
    const hit = this.nextHit;
    this.nextHit = (hit + 1) % this.o.combo.length; // back to 0 after the finisher
    this.begin(this.o.combo[hit]);
  }

  private begin(swing: SwingData): void {
    this.swing = swing;
    this.swingId++;
    this.started = true;
    this.queued = false;
    this.enter("windup");
  }

  private enter(phase: BladePhase): void {
    this.phase = phase;
    this.time = 0;
  }

  private length(): number {
    return this.phase === "windup" ? this.swing.windup : this.phase === "active" ? this.swing.active : this.swing.recovery;
  }
}
