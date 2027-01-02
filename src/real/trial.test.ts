import { expect, test } from "vitest";
import { transform } from "../story/transformation";
import { trial } from "./trial";

test("the shortcuts go round and end where they began", () => {
  const me = transform({ has: () => false }, 0);
  expect(trial.aged(me)).toBe(me);
  const ages = [1, 2, 3, 4].map(() => (trial.next("years"), trial.aged(me)));
  expect(ages.map((t) => t.beard)).toEqual([false, true, true, true]);
  expect(ages[3]).toMatchObject({ years: 70, old: 1, gray: 1 });
  trial.next("years");
  expect(trial.aged(me)).toBe(me);
  for (let i = 0; i < 7; i++) trial.next("parts");
  for (let i = 0; i < 3; i++) trial.next("outfit");
  expect([trial.parts, trial.outfit]).toEqual([null, null]);
});
