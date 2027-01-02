import { expect, it } from "vitest";
import { nearest } from "./padControls";

const at = (left: number, top: number, w = 100, h = 30) => ({ getBoundingClientRect: () => ({ left, top, right: left + w, bottom: top + h }) });

it("walks through a menu the way it looks", () => {
  const a = at(0, 0), b = at(0, 40), c = at(0, 80), right = at(300, 42), all = [a, b, c, right];
  expect(nearest(a, all, "down")).toBe(b);
  expect(nearest(c, all, "up")).toBe(b);
  expect(nearest(b, all, "right")).toBe(right);
  expect(nearest(right, all, "left")).toBe(b);
  expect(nearest(c, all, "down")).toBe(null);
});
