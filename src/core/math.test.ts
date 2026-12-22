import { describe, expect, it } from "vitest";
import { lerp, moveToward, smoothstep } from "./math";

describe("math helpers", () => {
  it("lerp blends between two values", () => {
    expect(lerp(10, 20, 0)).toBe(10);
    expect(lerp(10, 20, 0.5)).toBe(15);
    expect(lerp(10, 20, 1)).toBe(20);
  });
  it("moveToward goes both ways and never overshoots", () => {
    expect(moveToward(0, 1, 0.4)).toBeCloseTo(0.4);
    expect(moveToward(0.9, 1, 0.4)).toBe(1);
    expect(moveToward(1, 0, 0.4)).toBeCloseTo(0.6);
    expect(moveToward(0.1, 0, 0.4)).toBe(0);
  });
  it("smoothstep starts at 0, ends at 1, and is gentle at both ends", () => {
    expect(smoothstep(0)).toBe(0);
    expect(smoothstep(0.5)).toBe(0.5);
    expect(smoothstep(1)).toBe(1);
    expect(smoothstep(0.1)).toBeLessThan(0.1);
    expect(smoothstep(0.9)).toBeGreaterThan(0.9);
  });
});
