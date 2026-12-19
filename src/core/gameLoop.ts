// ─────────────────────────────────────────────────────────────────────────────
// FIXED-TICK GAME LOOP  ·  Issue #1  ·  ✏️ YOUR CODE GOES HERE
//
// The problem: browsers draw frames at uneven intervals (16 ms, then 21 ms,
// then 9 ms…), and at different rates on different screens (60 Hz, 144 Hz).
// If gameplay advanced by "however long the last frame took", a combo window
// or a dodge's invulnerability would last slightly different lengths of time
// on every machine and every frame.
//
// The fix: gameplay advances in identical, fixed-size steps called "ticks"
// (60 per second = 1/60 s each), no matter how frames arrive.
//
// Think of it as a bank account (the "accumulator"):
//   • Each frame DEPOSITS however much real time just passed.
//   • Each tick WITHDRAWS exactly one tick's worth of time (1/60 s).
//   • Withdraw as many whole ticks as the balance allows; carry the remainder
//     over to the next frame.
//
// Read docs/learning/issue-01-fixed-tick.md first. It walks you through this
// step by step, with hints. Run `npm test` to check your work.
// ─────────────────────────────────────────────────────────────────────────────

export interface FixedTickLoopOptions {
  /** Ticks per second. 60 means each tick is 1/60 s. */
  tickRate: number;
  /**
   * Safety cap: the most ticks allowed in a single frame. If the game freezes
   * for a second (tab switched, slow laptop), we must NOT try to catch up with
   * 60 ticks at once — that makes the next frame slow too, which needs even
   * more ticks… a "spiral of death". Excess time is thrown away instead.
   */
  maxTicksPerFrame: number;
  /** Called once per tick with the fixed tick length in seconds. Gameplay goes here. */
  onTick: (tickSeconds: number) => void;
}

export class FixedTickLoop {
  /** Length of one tick in seconds (e.g. 1/60 ≈ 0.01667). */
  readonly tickSeconds: number;
  /** Total ticks run since the game started (handy for debugging and for timers later). */
  tickCount = 0;

  private readonly maxTicksPerFrame: number;
  private readonly onTick: (tickSeconds: number) => void;
  /** The "bank balance": real time received but not yet spent on ticks, in seconds. */
  private accumulator = 0;

  constructor(options: FixedTickLoopOptions) {
    this.tickSeconds = 1 / options.tickRate;
    this.maxTicksPerFrame = options.maxTicksPerFrame;
    this.onTick = options.onTick;
  }

  /**
   * Call once per rendered frame with the real time since the previous frame.
   *
   * @param frameSeconds real elapsed time in seconds (e.g. 0.016 or 0.021).
   * @returns "alpha": how far we are between the last tick and the next one,
   *          from 0 (just ticked) up to (but not including) 1. Used in Step 4
   *          to smooth what's drawn on screen between ticks.
   */
  advance(frameSeconds: number): number {
    // TODO 1 — Ignore bad input. If frameSeconds is not a positive, finite
    //          number (negative, 0, NaN, Infinity), don't tick at all; just
    //          return the current alpha.

    // TODO 2 — Deposit: add this frame's time to the accumulator.

    // TODO 3 — Withdraw: while the accumulator holds at least one full tick,
    //          AND you haven't hit maxTicksPerFrame yet this frame:
    //            • call this.onTick(this.tickSeconds)
    //            • subtract one tick from the accumulator
    //            • add 1 to this.tickCount

    // TODO 4 — Spiral-of-death guard: if you stopped because of the cap and
    //          there's still at least a full tick left over, throw the excess
    //          away so the balance is less than one tick.

    // TODO 5 — Return alpha: the leftover balance as a fraction of one tick.

    // (Placeholder so the empty skeleton type-checks. Delete this line once your TODOs use these.)
    void [frameSeconds, this.maxTicksPerFrame, this.onTick, this.accumulator];
    return 0;
  }
}
