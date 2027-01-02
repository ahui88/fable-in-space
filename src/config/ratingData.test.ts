import { expect, test } from "vitest";
import { REVIEWS, reviewsFor, starsFor } from "./ratingData";

test("stars go from one to five, in halves, and three means nobody has an opinion", () => {
  expect(starsFor(0, 0)).toBe(3);
  expect(starsFor(1, 0)).toBe(5);
  expect(starsFor(0, 1)).toBe(1);
  for (let i = 0; i <= 20; i++) for (const s of [starsFor(i / 20, 0), starsFor(0, i / 20)]) {
    expect(s * 2).toBe(Math.round(s * 2));
    expect(s).toBeGreaterThanOrEqual(1);
    expect(s).toBeLessThanOrEqual(5);
  }
});

test("worse reviews only come to those who earn them", () => {
  expect(reviewsFor(0.05, 0)).toEqual([REVIEWS.good[0]]);
  expect(reviewsFor(0, 1)).toEqual([...REVIEWS.evil]);
  expect(reviewsFor(0, 0.4)).not.toContain(REVIEWS.evil[4]);
});
