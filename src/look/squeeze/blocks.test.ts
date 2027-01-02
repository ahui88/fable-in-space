import { describe, expect, test } from "vitest";
import { half, packAll, type Kind } from "./blocks";

const gray = (n: number) => { const p = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) p.set([(i * 7) % 256, (i * 3) % 256, i % 256, 255], i * 4); return p; };

describe("pictures packed for the graphics card", () => {
  test.each<Kind>(["bc7", "astc"])("%s: a quarter of the memory, with every smaller size down to one pixel", (kind) => {
    const levels = packAll(kind, gray(64), 64, 64);
    expect(levels.map((l) => l.length)).toEqual([4096, 1024, 256, 64, 16, 16, 16]);
  });
  test.each<Kind>(["bc7", "astc"])("%s: every block says which kind it is, or the card would show garbage", (kind) => {
    const [big] = packAll(kind, gray(32), 32, 32);
    for (let i = 0; i < big.length; i += 16) kind === "bc7" ? expect(big[i] & 0x7f).toBe(0x40) : expect((big[i] | (big[i + 1] << 8)) & 0x7ff).toBe(0x53);
  });
  test("the next smaller size is the average of four pixels", () => {
    expect([...half(new Uint8Array([0, 10, 20, 255, 4, 10, 20, 255, 0, 10, 20, 255, 4, 10, 20, 255]), 2, 2)]).toEqual([2, 10, 20, 255]);
  });
  test("a picture that isn't square works too", () => {
    expect(packAll("bc7", new Uint8Array(16 * 8 * 4), 16, 8).map((l) => l.length)).toEqual([128, 32, 16, 16, 16]);
  });
});
