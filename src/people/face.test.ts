import { describe, expect, it } from "vitest";
import { sculpt } from "./face";

const corners = [0.026, 1.622, 0.085, -0.026, 1.622, 0.085];
describe("sculpt", () => {
  it("changes nothing without wishes, and nothing below the neck", () => {
    expect([...sculpt(corners, {})]).toEqual([...Float32Array.from(corners)]);
    const hand = [0.026, 1.2, 0.085];
    expect([...sculpt(hand, { round: 1, smile: 1, nose: 1 })]).toEqual([...Float32Array.from(hand)]);
  });
  it("a smile lifts and widens both corners of the mouth equally", () => {
    const s = sculpt(corners, { smile: 1 });
    expect(s[1]).toBeGreaterThan(1.628);
    expect(s[0]).toBeGreaterThan(0.031);
    expect(s[3]).toBeCloseTo(-s[0]);
    expect(s[4]).toBeCloseTo(s[1]);
  });
  it("keeps the middle line in the middle, and finds a lower face", () => {
    expect(sculpt([0, 1.654, 0.11], { round: 1, nose: 1 })[0]).toBe(0);
    const low = sculpt([0.026, 1.582, 0.085], { smile: 1 }, 0.04);
    expect(low[1] - 1.582).toBeCloseTo(sculpt(corners, { smile: 1 })[1] - 1.622, 4);
  });
});
