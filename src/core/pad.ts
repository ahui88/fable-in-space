// PAD — reads a game controller and turns it into the same actions keys and mouse make.
//
// A browser doesn't tell you when a button goes down. You ask, every frame, and compare with
// the last answer. All of that is here, with no browser in it, so it can be tested: `read`
// takes two snapshots worth of numbers and says what changed.

import { BUTTON, PAD, PAD_ACTIONS, PAD_GESTURES, type PadButton } from "../config/padData";
import type { Action } from "./bindings";

/** The part of the browser's Gamepad we use. */
export interface PadState {
  id: string;
  axes: readonly number[];
  buttons: readonly { pressed: boolean; value: number }[];
}

export type Way = "up" | "down" | "left" | "right";

export interface PadNews {
  /** -1..1, the middle cut out. y = forward. */
  move: { x: number; y: number };
  /** Radians to turn this frame. */
  look: { x: number; y: number };
  down: PadButton[];
  up: PadButton[];
  /** For menus: a direction was pushed, or has been held long enough to count again. */
  way: Way | null;
  /** Anything at all: whoever holds this controller is playing with it. */
  isUsed: boolean;
}

const NAMES = Object.keys(BUTTON) as PadButton[];

/** Cuts out the middle and the corners, so a slow push is slow in every direction. */
export function stick(x: number, y: number, dead = PAD.deadZone): { x: number; y: number; size: number } {
  const size = Math.hypot(x, y);
  if (!(size > dead)) return { x: 0, y: 0, size: 0 };
  const out = Math.min(1, (size - dead) / (PAD.full - dead));
  return { x: (x / size) * out, y: (y / size) * out, size: out };
}

export class PadReader {
  private before = new Set<PadButton>();
  private hurried = 0;
  private wayNow: Way | null = null;
  private wayIn = 0;

  read(pad: PadState, dt: number): PadNews {
    const now = new Set(NAMES.filter((n) => {
      const b = pad.buttons[BUTTON[n]];
      return !!b && (b.pressed || b.value > PAD.trigger);
    }));
    const left = stick(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
    const right = stick(pad.axes[2] ?? 0, pad.axes[3] ?? 0);

    this.hurried = right.size >= 0.99 ? this.hurried + dt : 0;
    const l = PAD.look;
    const speed = right.size > 0 ? (right.size ** l.curve / right.size) * l.speed * (this.hurried > l.hurryAfter ? l.hurry : 1) * dt : 0;

    const pushed: Way | null = now.has("UP") ? "up" : now.has("DOWN") ? "down" : now.has("LEFT") ? "left" : now.has("RIGHT") ? "right"
      : left.size < 0.6 ? null : Math.abs(left.x) > Math.abs(left.y) ? (left.x > 0 ? "right" : "left") : left.y > 0 ? "down" : "up";
    let way: Way | null = null;
    if (pushed !== this.wayNow) {
      this.wayNow = way = pushed;
      this.wayIn = PAD.repeat.first;
    } else if (pushed && (this.wayIn -= dt) <= 0) {
      way = pushed;
      this.wayIn = PAD.repeat.next;
    }

    const news: PadNews = {
      move: { x: left.x, y: -left.y || 0 },
      look: { x: right.x * speed, y: right.y * speed * l.upDown },
      down: [...now].filter((n) => !this.before.has(n)),
      up: [...this.before].filter((n) => !now.has(n)),
      way,
      isUsed: now.size > 0 || left.size > 0.3 || right.size > 0.3,
    };
    this.before = now;
    return news;
  }

  /** Forget what was held: the next menu or place starts fresh. Buttons still down don't count as new. */
  get held(): ReadonlySet<PadButton> {
    return this.before;
  }
}

/**
 * From buttons to actions while playing. Two things need memory: D-pad up (a tap nods, held it
 * asks which gesture) and the left stick's click (sprint until you stop).
 */
export class PadActions {
  private gesture: { time: number; used: boolean } | null = null;
  private sprints = false;
  private holding = new Map<PadButton, Action>();

  get isChoosingGesture(): boolean {
    return this.gesture !== null && !this.gesture.used && this.gesture.time > PAD.gestureHold;
  }

  /** @param isFlying out in space the parry button is the boost */
  step(news: PadNews, dt: number, isFlying: boolean): { press: Action[]; release: Action[]; sprint: boolean; gun: number; snap: boolean } {
    const press: Action[] = [], release: Action[] = [];
    let gun = 0, snap = false;
    if (this.gesture) this.gesture.time += dt;
    for (const b of news.down) {
      if (b === "UP" && !isFlying) this.gesture = { time: 0, used: false };
      else if (this.gesture && PAD_GESTURES[b]) {
        press.push(PAD_GESTURES[b] as Action);
        release.push(PAD_GESTURES[b] as Action);
        this.gesture.used = true;
      } else if (b === "L3") this.sprints = !this.sprints;
      else if (b === "R3") snap = true;
      else if (b === "LEFT") gun = -1;
      else if (b === "RIGHT") gun = 1;
      else if (b === "LB" && isFlying) this.sprints = true;
      else {
        const a = PAD_ACTIONS[b];
        if (a) {
          press.push(a);
          this.holding.set(b, a);
        }
      }
    }
    for (const b of news.up) {
      if (b === "UP" && this.gesture) {
        if (!this.gesture.used && this.gesture.time <= PAD.gestureHold) press.push("emote1"), release.push("emote1");
        this.gesture = null;
      }
      if (b === "LB" && isFlying) this.sprints = false;
      const a = this.holding.get(b);
      this.holding.delete(b);
      // X and RT are both the blade: let go only when neither is down
      if (a && ![...this.holding.values()].includes(a)) release.push(a);
    }
    if (!isFlying && Math.hypot(news.move.x, news.move.y) < 0.4) this.sprints = false;
    return { press, release, sprint: this.sprints, gun, snap };
  }

  /** A menu opened, or somebody talks. */
  clear(): void {
    this.gesture = null;
    this.sprints = false;
    this.holding.clear();
  }
}
