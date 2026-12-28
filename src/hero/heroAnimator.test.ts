import { describe, expect, it } from "vitest";
import { BLADE } from "../config/combatData";
import { SWING_CLIPS, type Clip } from "../config/heroAnimData";
import { gaitMix, HeroAnimator, swingTime, type FighterPose, type HeroAction, type MoveInfo } from "./heroAnimator";
import { Track } from "./track";

const TICK = 1 / 60;
const LENGTHS: Partial<Record<Clip, number>> = { Aim: 0.17, Shoot: 0.63, JumpStart: 1.33, JumpLoop: 2.5, Heavy: 4.3, Death: 2.4 };
const make = () => new HeroAnimator((c) => LENGTHS[c] ?? 1);
const calm: FighterPose = { action: null, bladePower: 0, bladeLength: 1, boosted: false, gun: "returnToSender", heat: 0, overheated: false, sinceShot: Infinity, sinceWell: Infinity, sinceHurt: Infinity, sinceParry: Infinity };
const still: MoveInfo = { onGround: true, jumped: false, aiming: false, speed: 0, direction: 0 };
const run = (a: HeroAnimator, seconds: number, move: Partial<MoveInfo> = {}, pose: Partial<FighterPose> = {}) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) a.tick(TICK, { ...still, ...move }, { ...calm, ...pose });
  return a.shot;
};
const doing = (action: HeroAction) => ({ action });

describe("swings follow the fight's timing", () => {
  it("has a clip for every swing in combatData", () => {
    for (const s of [...BLADE.combo, BLADE.heavy]) expect(SWING_CLIPS[s.name], s.name).toBeDefined();
  });
  it("reaches the hit exactly when the hit begins, and moves on without a jump", () => {
    for (const [name, { marks }] of Object.entries(SWING_CLIPS)) {
      expect(swingTime(name, "windup", 1)).toBeCloseTo(marks[1]);
      expect(swingTime(name, "active", 0)).toBeCloseTo(marks[1]);
      expect(swingTime(name, "active", 1)).toBeCloseTo(swingTime(name, "recovery", 0));
      expect([...marks].sort((a, b) => a - b)).toEqual([...marks]);
    }
  });
  it("in mid-air only the upper body swings", () => {
    const a = make();
    run(a, 0.2, { onGround: false, jumped: true });
    const s = run(a, TICK, { onGround: false }, doing({ kind: "swing", id: 1, name: "light 1", phase: "active", progress: 0 }));
    expect(s.upper?.clip).toBe("Slash1");
    expect(s.body[0].clip).toBe("JumpStart");
  });
});

describe("walking and running", () => {
  it("weights always add up to 1", () => {
    for (let v = 0; v < 12; v += 0.25) {
      const { idle, weights } = gaitMix(v);
      expect(idle + weights.reduce((x, y) => x + y)).toBeCloseTo(1);
    }
  });
  it("one cycle of steps covers one stride of ground", () => {
    const a = make();
    const stride = gaitMix(5).stride;
    const from = run(a, 0.5, { speed: 5 }).body[2].time;
    const to = run(a, stride / 5, { speed: 5 }).body[2].time;
    expect(to).toBeCloseTo(from, 1);
  });
  it("aiming: legs turn to walk sideways, and step backward instead of turning around", () => {
    const a = make();
    expect(run(a, 1, { aiming: true, speed: 3, direction: Math.PI / 2 }).legTurn).toBeCloseTo(Math.PI / 2, 1);
    expect(run(a, 1, { aiming: true, speed: 3, direction: Math.PI }).legTurn).toBeCloseTo(0, 1);
    const before = a.shot.body[2].time;
    expect(run(a, TICK, { aiming: true, speed: 3, direction: Math.PI }).body[2].time).toBeLessThan(before || 1);
  });
});

describe("in the air", () => {
  it("ignores bumps in the floor, but not a jump", () => {
    const a = make();
    expect(run(a, 0.05, { onGround: false }).key).toBe("move");
    expect(run(make(), TICK, { onGround: false, jumped: true }).key).toBe("air");
    expect(run(a, 0.2, { onGround: false }).key).toBe("air");
  });
  it("lands after a real fall only, and it wears off", () => {
    const a = make();
    run(a, 0.15, { onGround: false });
    expect(run(a, TICK).land).toBeNull();
    run(a, 0.6, { onGround: false });
    expect(run(a, TICK).land?.weight).toBeGreaterThan(0.5);
    expect(run(a, 1).land).toBeNull();
  });
});

it("rolling backward plays the roll in reverse", () => {
  const time = (progress: number, backward: boolean) => run(make(), TICK, {}, doing({ kind: "roll", progress, backward })).body[0].time;
  expect(time(0, true)).toBeCloseTo(time(1, false));
  expect(time(1, true)).toBeLessThan(0.15); // back on his feet, not halfway through the dive
});

it("aiming keeps the legs running; the power and a hit take the upper body", () => {
  const a = make();
  const s = run(a, 0.2, { aiming: true, speed: 3 }, { sinceShot: 0.05 });
  expect([s.upper?.clip, s.aims]).toEqual(["Shoot", true]);
  expect(run(a, TICK, {}, { sinceWell: 0.1 }).upper?.clip).toBe("Cast");
  expect(run(a, TICK, {}, { sinceHurt: 0.1 }).upper?.clip).toBe("Hurt");
});

it("draws between two ticks, also when a loop starts over", () => {
  const a = make();
  let last = -1;
  for (let i = 0; i < 240; i++) {
    run(a, TICK, { speed: 5 });
    const [x, y] = [a.between(0.25).body[2].time, a.between(0.75).body[2].time];
    if (y > x) expect(y - x).toBeLessThan(0.02);
    else expect(x - y).toBeGreaterThan(0.9); // wrapped around
    last = y;
  }
  expect(last).toBeGreaterThanOrEqual(0);
  a.holdStill();
  expect(a.between(0.5)).toBe(a.shot);
});

it("the end of a clip that doesn't loop stays the end", () => {
  const a = make();
  run(a, 3 * TICK, {}, doing({ kind: "down", seconds: 2.45 }));
  expect(a.between(0.5).body[0].time).toBeCloseTo(2.4);
});

it("shooting right after throwing the power brings the gun back up", () => {
  expect(run(make(), TICK, { aiming: true }, { sinceWell: 0.2, sinceShot: 0.05 }).upper?.clip).toBe("Shoot");
});

describe("Track", () => {
  const out = new Float32Array(4);
  it("reads between keys, and holds the ends", () => {
    const t = new Track(Float32Array.of(0, 1, 3), Float32Array.of(0, 0, 0, 2, 0, 0, 4, 0, 0), 3);
    expect([-1, 0.5, 2, 9].map((x) => t.read(x, out)[0])).toEqual([0, 1, 3, 4]);
  });
  it("turns the short way around", () => {
    const t = new Track(Float32Array.of(0, 1), Float32Array.of(0, 0, 0, 1, 0, 0, 0, -1), 4);
    expect(Math.abs(t.read(0.5, out)[3])).toBeCloseTo(1);
  });
});
