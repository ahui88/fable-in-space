// PAD DATA — what a game controller's buttons and sticks do, what they're called, and how it shakes.
//
// Numbers follow the browser's "standard" layout, which Xbox and PlayStation controllers both use.

import type { Action } from "../core/bindings";

export const PAD = {
  /** Sticks never rest exactly in the middle. Below this (0..1) they count as let go. */
  deadZone: 0.16,
  /** Above this a stick counts as pushed all the way. */
  full: 0.96,
  trigger: 0.35,
  look: {
    /** Radians a second with the stick all the way over, and how much slower up and down is. */
    speed: 2.9, upDown: 0.62,
    /** Small pushes turn slowly, for aiming. 1 = even. */
    curve: 1.9,
    /** Held all the way for this many seconds: turn faster. */
    hurryAfter: 0.28, hurry: 1.5,
  },
  /** Menus: seconds until a held direction repeats, and between repeats. */
  repeat: { first: 0.38, next: 0.13 },
  /** D-pad up, held this long, asks which gesture. Shorter: a nod. */
  gestureHold: 0.22,
  /** R3: turn to the nearest robot in this range (meters) and this far to the side (degrees). */
  snap: { range: 26, angle: 110, seconds: 0.28 },
};

export const BUTTON = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 } as const;
export type PadButton = keyof typeof BUTTON;

/** Buttons that are simply an action. Everything with a second meaning is in core/pad.ts. */
export const PAD_ACTIONS: Partial<Record<PadButton, Action>> = {
  A: "jump", B: "dodge", X: "attack", Y: "interact", LB: "parry", RB: "power1", LT: "aim", RT: "attack", DOWN: "power2", RIGHT: "nextGun",
};
/** While D-pad up is held, these four pick a gesture. */
export const PAD_GESTURES: Partial<Record<PadButton, Action>> = { A: "emote1", B: "emote2", X: "emote3", Y: "emote4" };

type Names = Record<PadButton, string>;
const XBOX: Names = { A: "A", B: "B", X: "X", Y: "Y", LB: "LB", RB: "RB", LT: "LT", RT: "RT", VIEW: "View", MENU: "Menu", L3: "L3", R3: "R3", UP: "D-pad ↑", DOWN: "D-pad ↓", LEFT: "D-pad ←", RIGHT: "D-pad →" };
const SONY: Names = { ...XBOX, A: "✕", B: "○", X: "□", Y: "△", LB: "L1", RB: "R1", LT: "L2", RT: "R2", VIEW: "Share", MENU: "Options" };

/** @param id what the browser says the controller is */
export const padNames = (id: string): Names => (/054c|sony|dualsense|dualshock|playstation|ps[345]/i.test(id) ? SONY : XBOX);

/** What hints call an action when a controller is in use. */
export function padLabels(id: string): Record<Action, string> {
  const n = padNames(id);
  return {
    moveForward: "Left stick", moveBack: "", moveLeft: "", moveRight: "", sprint: n.L3, jump: n.A, dodge: n.B, attack: n.RT, aim: n.LT, nextGun: n.RIGHT,
    parry: n.LB, power1: n.RB, power2: n.DOWN, interact: n.Y, upgrades: n.VIEW, mirror: `${n.VIEW}, then ${n.RB}`, work: `${n.VIEW}, then ${n.LB}`,
    emote1: n.UP, emote2: `${n.UP} + ${n.B}`, emote3: `${n.UP} + ${n.X}`, emote4: `${n.UP} + ${n.Y}`, mute: "M", toggleDebug: "`",
  };
}

/** What you feel when the game makes a sound: heavy motor, light motor (0..1), milliseconds. */
export const RUMBLE: Record<string, [number, number, number]> = {
  hit: [0.15, 0.4, 70], heavyHit: [0.7, 0.5, 150], hurt: [0.8, 0.6, 210], parry: [0.5, 1, 170], perfect: [0.2, 0.9, 120], clang: [0.1, 0.6, 80], guard: [0, 0.25, 50],
  shot: [0.1, 0.35, 50], scan: [0.1, 0.35, 50], complaint: [0.8, 0.6, 180], splash: [0.35, 0.3, 120], zip: [0, 0.3, 40], regards: [0.1, 0.4, 70], overheat: [0.2, 0.6, 300],
  shieldBreak: [0.7, 0.8, 220], danger: [0.45, 0.1, 220], rage: [0.9, 0.5, 700], death: [0.3, 0.3, 130], well: [0.25, 0.1, 1200], pop: [1, 0.8, 260], knockout: [1, 0.3, 600],
  engine: [0.4, 0.2, 900], dig: [0.3, 0.3, 140], door: [0.15, 0.1, 90], gate: [0.4, 0.2, 350],
};
