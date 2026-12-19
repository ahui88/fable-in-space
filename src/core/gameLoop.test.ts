// Tests for the fixed-tick loop (issue #1).
// Run `npm test`. Each test is a small, checkable promise your code must keep.
// Start with all of them failing; make them pass one at a time, top to bottom.

import { describe, expect, it } from "vitest";
import { FixedTickLoop } from "./gameLoop";

/** Make a 60 Hz loop that records every tick it runs. */
function makeLoop(maxTicksPerFrame = 5) {
  const ticks: number[] = [];
  const loop = new FixedTickLoop({ tickRate: 60, maxTicksPerFrame, onTick: (dt) => ticks.push(dt) });
  return { loop, ticks };
}

const TICK = 1 / 60;

describe("FixedTickLoop", () => {
  it("1. a short frame (less than one tick) runs no ticks", () => {
    const { loop, ticks } = makeLoop();
    loop.advance(0.01); // 10 ms < 16.7 ms
    expect(ticks.length).toBe(0);
  });

  it("2. a frame of exactly one tick runs one tick", () => {
    const { loop, ticks } = makeLoop();
    loop.advance(TICK);
    expect(ticks.length).toBe(1);
  });

  it("3. every tick receives the same fixed tick length, never the frame time", () => {
    const { loop, ticks } = makeLoop();
    loop.advance(0.05);
    expect(ticks.length).toBeGreaterThan(0);
    for (const dt of ticks) expect(dt).toBeCloseTo(TICK, 10);
  });

  it("4. leftover time carries over to the next frame (the bank balance)", () => {
    const { loop, ticks } = makeLoop();
    loop.advance(0.01); // balance 10 ms — no tick yet
    expect(ticks.length).toBe(0);
    loop.advance(0.01); // balance 20 ms — enough for one tick, 3.3 ms left over
    expect(ticks.length).toBe(1);
  });

  it("5. a long frame runs several ticks to catch up", () => {
    const { loop, ticks } = makeLoop();
    loop.advance(0.05); // 50 ms = 3 whole ticks (50 / 16.7)
    expect(ticks.length).toBe(3);
  });

  it("6. one simulated second at uneven frame rates runs ~60 ticks", () => {
    const { loop, ticks } = makeLoop();
    const frames = [0.016, 0.021, 0.009, 0.033, 0.016, 0.012, 0.025];
    let elapsed = 0;
    let i = 0;
    while (elapsed < 1) {
      const f = frames[i++ % frames.length];
      loop.advance(f);
      elapsed += f;
    }
    expect(ticks.length).toBeGreaterThanOrEqual(59);
    expect(ticks.length).toBeLessThanOrEqual(61);
  });

  it("7. a huge hitch never runs more than maxTicksPerFrame (spiral-of-death guard)", () => {
    const { loop, ticks } = makeLoop(5);
    loop.advance(1.0); // the tab froze for a whole second
    expect(ticks.length).toBe(5);
  });

  it("8. after a hitch, the excess time is thrown away (no slow-motion catch-up)", () => {
    const { loop, ticks } = makeLoop(5);
    loop.advance(1.0);
    loop.advance(TICK); // the next normal frame should run just one tick
    expect(ticks.length).toBe(6);
  });

  it("9. returns alpha: how far we are toward the next tick (0 to just under 1)", () => {
    const { loop } = makeLoop();
    const alpha = loop.advance(0.025); // 1 tick (16.7 ms) + 8.3 ms left = half a tick
    expect(alpha).toBeCloseTo(0.5, 2);
  });

  it("10. ignores bad frame times (0, negative, NaN, Infinity)", () => {
    const { loop, ticks } = makeLoop();
    for (const bad of [0, -0.5, NaN, Infinity]) loop.advance(bad);
    expect(ticks.length).toBe(0);
  });

  it("11. counts every tick in tickCount", () => {
    const { loop } = makeLoop();
    loop.advance(0.05);
    loop.advance(0.05);
    expect(loop.tickCount).toBe(6);
  });
});
