import { describe, expect, it } from "vitest";
import { BUTTON, PAD, padLabels, type PadButton } from "../config/padData";
import { PadActions, PadReader, stick, type PadState } from "./pad";

const pad = (down: PadButton[] = [], axes = [0, 0, 0, 0]): PadState => ({ id: "Xbox", axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.some((d) => BUTTON[d] === i), value: 0 })) });
const DT = 1 / 60;

describe("sticks", () => {
  it("a worn stick that doesn't rest in the middle does nothing", () => expect(stick(0.1, -0.1)).toEqual({ x: 0, y: 0, size: 0 }));
  it("starts from nothing at the edge of the dead zone, and a full push is exactly 1", () => {
    expect(stick(PAD.deadZone + 0.001, 0).size).toBeLessThan(0.01);
    expect(stick(1, 0).x).toBe(1);
    expect(Math.hypot(stick(1, 1).x, stick(1, 1).y)).toBeCloseTo(1);
  });
  it("forward on the stick is forward, and no stick at all is standing still", () => {
    expect(new PadReader().read(pad([], [0, -1, 0, 0]), DT).move.y).toBe(1);
    expect(new PadReader().read({ id: "", axes: [], buttons: [] }, DT)).toMatchObject({ move: { x: 0, y: 0 }, isUsed: false, way: null });
  });
  it("half a push turns much less than half as fast, and a long full one hurries", () => {
    const r = new PadReader();
    const half = r.read(pad([], [0, 0, 0.56, 0]), DT).look.x, full = r.read(pad([], [0, 0, 1, 0]), DT).look.x;
    expect(half).toBeLessThan(full * 0.35);
    for (let i = 0; i < 30; i++) r.read(pad([], [0, 0, 1, 0]), DT);
    expect(r.read(pad([], [0, 0, 1, 0]), DT).look.x).toBeCloseTo(full * PAD.look.hurry);
  });
});

describe("buttons", () => {
  it("say once that they went down, and once that they came up", () => {
    const r = new PadReader();
    expect(r.read(pad(["A"]), DT).down).toEqual(["A"]);
    expect(r.read(pad(["A"]), DT).down).toEqual([]);
    expect(r.read(pad(), DT).up).toEqual(["A"]);
  });
  it("a trigger counts from a third of the way", () => {
    const p = pad();
    (p.buttons as { pressed: boolean; value: number }[])[7] = { pressed: false, value: 0.5 };
    expect(new PadReader().read(p, DT).down).toEqual(["RT"]);
  });
  it("a held direction repeats in menus, after a pause", () => {
    const r = new PadReader();
    expect(r.read(pad(["DOWN"]), DT).way).toBe("down");
    let n = 0;
    for (let i = 0; i < 60; i++) if (r.read(pad(["DOWN"]), DT).way) n++;
    expect(n).toBeGreaterThan(3);
    expect(n).toBeLessThan(7);
  });
});

describe("actions", () => {
  const run = (frames: PadButton[][], flying = false, move = [0, -1, 0, 0]) => {
    const r = new PadReader(), a = new PadActions();
    return frames.map((f) => a.step(r.read(pad(f, move), DT), DT, flying));
  };
  it("a tap up nods, holding it lets you pick", () => {
    expect(run([["UP"], []])[1].press).toEqual(["emote1"]);
    const long = run([...Array.from({ length: 20 }, () => ["UP"] as PadButton[]), ["UP", "Y"], ["UP"], []]);
    expect(long[20].press).toEqual(["emote4"]);
    expect(long[22].press).toEqual([]);
  });
  it("the blade stays drawn while one of its two buttons is down", () => {
    const s = run([["X"], ["X", "RT"], ["RT"], []]);
    expect(s[2].release).toEqual([]);
    expect(s[3].release).toEqual(["attack"]);
  });
  it("sprints after one click until you stop", () => {
    const r = new PadReader(), a = new PadActions();
    a.step(r.read(pad(["L3"], [0, -1, 0, 0]), DT), DT, false);
    expect(a.step(r.read(pad([], [0, -1, 0, 0]), DT), DT, false).sprint).toBe(true);
    expect(a.step(r.read(pad(), DT), DT, false).sprint).toBe(false);
  });
  it("in space the parry button is the boost", () => {
    const s = run([["LB"], ["LB"], []], true);
    expect([s[0].press, s[1].sprint, s[2].sprint]).toEqual([[], true, false]);
  });
});

it("a PlayStation controller reads its own names", () => {
  expect(padLabels("DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c)").jump).toBe("✕");
  expect(padLabels("Xbox 360 Controller").jump).toBe("A");
});
