// ─────────────────────────────────────────────────────────────────────────────
// JUMP ASSIST — two invisible tricks that make jumping feel fair (issue #2).
//
//   • Coyote time: you can still jump for a moment after running off a ledge.
//   • Jump buffer: a jump pressed just before landing fires when you land.
//
// Each trick is a countdown timer. Something refills it, every tick drains it,
// and it "counts" while there is time left on it.
// ─────────────────────────────────────────────────────────────────────────────

/** Less time than this counts as zero (repeated subtraction leaves tiny rounding errors). */
const ALMOST_ZERO = 1e-9;

export interface JumpAssistOptions {
  /** Seconds after leaving the ground during which you can still jump. 0 = off. */
  coyoteTime: number;
  /** Seconds a jump press is remembered while you can't jump yet. 0 = off. */
  jumpBufferTime: number;
}

export class JumpAssist {
  private coyoteLeft = 0;
  private bufferLeft = 0;

  constructor(private readonly options: JumpAssistOptions) {}

  /**
   * Call once per gameplay tick.
   * @param allowed false while busy (rolling, swinging). A press is still remembered.
   * @returns true if the hero should jump on this tick.
   */
  tick(dt: number, onGround: boolean, jumpPressed: boolean, allowed = true): boolean {
    // Refill each timer, or let it run down by one tick.
    this.coyoteLeft = onGround ? this.options.coyoteTime : this.coyoteLeft - dt;
    this.bufferLeft = jumpPressed ? this.options.jumpBufferTime : this.bufferLeft - dt;

    const canJump = onGround || this.coyoteLeft > ALMOST_ZERO;
    const wantsJump = jumpPressed || this.bufferLeft > ALMOST_ZERO;
    if (!canJump || !wantsJump || !allowed) return false;

    // Spend both timers, so one press gives one jump and never a double jump.
    this.reset();
    return true;
  }

  /** Forget everything (after a jump or a respawn). */
  reset(): void {
    this.coyoteLeft = 0;
    this.bufferLeft = 0;
  }
}
