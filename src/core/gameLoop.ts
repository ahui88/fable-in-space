// ─────────────────────────────────────────────────────────────────────────────
// FIXED-TICK GAME LOOP  ·  Issue #1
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
// Background: docs/learning/issue-01-fixed-tick.md. Tests: `npm test`.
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
    // 1. Ignore bad input: a frame time must be a finite number above zero.
    if (!Number.isFinite(frameSeconds) || frameSeconds <= 0) {
      return this.accumulator / this.tickSeconds;
    }

    // 2. Deposit: add this frame's time to the balance.
    this.accumulator += frameSeconds;

    // 3. Withdraw: run whole ticks while the balance covers one, up to the cap.
    let ticksThisFrame = 0;
    while (this.accumulator >= this.tickSeconds && ticksThisFrame < this.maxTicksPerFrame) {
      this.onTick(this.tickSeconds);
      this.accumulator -= this.tickSeconds;
      this.tickCount += 1;
      ticksThisFrame += 1;
    }

    // 4. Spiral-of-death guard: still a full tick left means we hit the cap,
    //    so drop the backlog instead of trying to catch up.
    if (this.accumulator >= this.tickSeconds) {
      this.accumulator = 0;
    }

    // 5. Alpha: the leftover balance as a fraction of one tick.
    return this.accumulator / this.tickSeconds;
  }
}
