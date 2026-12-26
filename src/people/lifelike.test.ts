import { describe, expect, it } from "vitest";
import { HERO_LOOK } from "../config/looks";
import { calmEyes, lifelike } from "./lifelike";

describe("lifelike people", () => {
  it("are leaner, but stronger still means stronger", () => {
    const builds = [-1, -0.5, 0, 0.5, 1].map((build) => lifelike({ ...HERO_LOOK, build }).build);
    expect(builds[4]).toBeLessThan(0.6);
    expect(builds[0]).toBe(-1);
    for (let i = 1; i < builds.length; i++) expect(builds[i]).toBeGreaterThan(builds[i - 1]);
  });
  it("keep the face someone asked for", () => {
    expect(lifelike({ ...HERO_LOOK, face: { smile: 1 } }).face?.smile).toBe(1);
    expect(lifelike(HERO_LOOK).face?.brows).toBeGreaterThan(0);
  });
  it("have smaller eyes, and nothing else moves", () => {
    const at = Float32Array.from([0.04, 1.706, 0.08, -0.04, 1.706, 0.08, 0, 1.0, 0]);
    const out = calmEyes(at.slice(), 0);
    expect(out[0]).toBeLessThan(at[0]);
    expect(out[3]).toBeGreaterThan(at[3]);
    expect([...out.slice(6)]).toEqual([...at.slice(6)]);
  });
});
