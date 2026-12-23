import { describe, expect, it } from "vitest";
import { reshape, shapeWeights, type BoneInfo } from "./bodyShape";

const arm: BoneInfo = { region: "arm", start: [0, 0, 0], end: [1, 0, 0] };
const head: BoneInfo = { region: "head", start: [0, 1, 0], end: [0, 2, 0] };
const only = (bone: number, weight = 1) => [[bone, 0, 0, 0], [weight, 0, 0, 0]];
const run = (p: number[], bone: number, shape: object, weight = 1) => {
  const [i, w] = only(bone, weight);
  return [...reshape(p, i, w, [arm, head], shape)].map((n) => +n.toFixed(4));
};

describe("reshape", () => {
  it("makes a limb thicker without making it longer", () => {
    expect(run([0.8, 0.1, 0], 0, { arm: 1.5 })).toEqual([0.8, 0.15, 0]);
  });
  it("grows a head in every direction, from the neck", () => {
    expect(run([0.2, 1.4, 0], 1, { head: 1.5 })).toEqual([0.3, 1.6, 0]);
  });
  it("changes a vertex as much as the bone moves it, so parts blend into each other", () => {
    expect(run([0.8, 0.1, 0], 0, { arm: 1.5 }, 0.5)).toEqual([0.8, 0.125, 0]);
  });
  it("leaves parts alone that the shape doesn't mention", () => {
    expect(run([0.8, 0.1, 0], 0, { head: 2 })).toEqual([0.8, 0.1, 0]);
  });
});

it("shapeWeights: the sliders' middle is the normal body", () => {
  expect(Object.values(shapeWeights(0, 0))).toEqual([0, 0, 0, 0]);
  expect(shapeWeights(-0.5, 1)).toEqual({ bulky: 0, lean: 0.5, young: 0, old: 1 });
});
