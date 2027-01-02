import { describe, expect, it } from "vitest";
import { SpeedLog } from "./speedLog";

const run = (log: SpeedLog, place: string, ms: number, n: number) => {
  for (let i = 0; i < n; i++) log.frame(place, ms / 1000, "full");
};

describe("speed log", () => {
  it("an even 60 reads as 60, average and slowest", () => {
    const log = new SpeedLog();
    run(log, "town", 16.67, 1200);
    const [r] = log.report();
    expect(r.average).toBeCloseTo(60, 0);
    expect(r.low).toBeGreaterThan(52);
    expect(r.hitches).toBe(0);
  });
  it("finds the hitches an average hides", () => {
    const log = new SpeedLog();
    run(log, "town", 16.67, 300); // the first seconds after loading don't count
    for (let i = 0; i < 20; i++) run(log, "town", 16.67, 60), run(log, "town", 150, 1);
    const [r] = log.report();
    expect(r.average).toBeGreaterThan(50);
    expect(r.low).toBeLessThan(8);
    expect(r.hitches).toBe(20);
  });
  it("keeps places apart, longest first, and forgets the ones you only passed", () => {
    const log = new SpeedLog();
    run(log, "ship", 10, 1000);
    run(log, "town", 20, 1000);
    run(log, "casino", 20, 20);
    expect(log.report().map((r) => r.place)).toEqual(["town", "ship"]);
  });
  it("coming back from another window isn't a hitch", () => {
    const log = new SpeedLog();
    run(log, "town", 16, 1000);
    log.frame("town", 60, "full");
    expect(log.report()[0].hitches).toBe(0);
  });
});
