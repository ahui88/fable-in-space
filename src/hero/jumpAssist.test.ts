// Tests for coyote time + jump buffering (issue #2). Run `npm test`.

import { describe, expect, it } from "vitest";
import { JumpAssist } from "./jumpAssist";

const TICK = 1 / 60;
const make = (coyoteTime = 0.1, jumpBufferTime = 0.1) => new JumpAssist({ coyoteTime, jumpBufferTime });

/** Run `count` ticks with no jump press; returns how many jumps fired. */
function wait(jump: JumpAssist, count: number, onGround: boolean): number {
  let fired = 0;
  for (let i = 0; i < count; i++) if (jump.tick(TICK, onGround, false)) fired++;
  return fired;
}

describe("JumpAssist", () => {
  it("jumps right away when pressed on the ground", () => {
    expect(make().tick(TICK, true, true)).toBe(true);
  });

  it("never jumps without a press", () => {
    const jump = make();
    expect(wait(jump, 10, true) + wait(jump, 10, false) + wait(jump, 10, true)).toBe(0);
  });

  it("coyote: allows a jump shortly after leaving a ledge, but not later", () => {
    const early = make();
    wait(early, 1, true);
    wait(early, 3, false);
    expect(early.tick(TICK, false, true)).toBe(true);

    const late = make();
    wait(late, 1, true);
    wait(late, 8, false);
    expect(late.tick(TICK, false, true)).toBe(false);
  });

  it("coyote: never gives a second jump in mid-air", () => {
    const jump = make();
    expect(jump.tick(TICK, true, true)).toBe(true);
    expect(jump.tick(TICK, false, true)).toBe(false);
  });

  it("buffer: a press shortly before landing fires exactly once on landing", () => {
    const jump = make();
    expect(jump.tick(TICK, false, true)).toBe(false);
    expect(wait(jump, 3, false)).toBe(0);
    expect(jump.tick(TICK, true, false)).toBe(true);
    expect(wait(jump, 10, true)).toBe(0);
  });

  it("buffer: a press long before landing is forgotten", () => {
    const jump = make();
    jump.tick(TICK, false, true);
    wait(jump, 8, false);
    expect(wait(jump, 5, true)).toBe(0);
  });

  it("setting both windows to 0 turns the tricks off; normal jumps still work", () => {
    const jump = make(0, 0);
    wait(jump, 1, true);
    expect(jump.tick(TICK, false, true)).toBe(false); // just left the ledge
    expect(jump.tick(TICK, true, false)).toBe(false); // landed right after a press
    expect(jump.tick(TICK, true, true)).toBe(true);
  });

  it("reset forgets a remembered press", () => {
    const jump = make();
    jump.tick(TICK, false, true);
    jump.reset();
    expect(jump.tick(TICK, true, false)).toBe(false);
  });
});
