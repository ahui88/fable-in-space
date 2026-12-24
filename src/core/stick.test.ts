import { describe, expect, it } from "vitest";
import { readStick } from "./stick";

const o = { radius: 50, deadZone: 0.2, sprintAt: 1.3 };

describe("readStick", () => {
  it("ignores a thumb that only rests there", () => {
    expect(readStick(6, -6, o)).toEqual({ x: 0, y: 0, sprint: false });
  });
  it("pushing up is forward, and half a push walks slower", () => {
    const half = readStick(0, -30, o);
    expect(half.y).toBeCloseTo(0.5);
    expect(readStick(0, -50, o).y).toBeCloseTo(1);
  });
  it("is never faster than full speed, also diagonally", () => {
    const s = readStick(200, 200, o);
    expect(Math.hypot(s.x, s.y)).toBeCloseTo(1);
  });
  it("sprints past the edge, but only forward", () => {
    expect(readStick(0, -60, o).sprint).toBe(false);
    expect(readStick(10, -70, o).sprint).toBe(true);
    expect(readStick(70, 0, o).sprint).toBe(false);
    expect(readStick(0, 70, o).sprint).toBe(false);
  });
});
