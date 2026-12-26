// ─────────────────────────────────────────────────────────────────────────────
// GAZE — where somebody looks, and how eyes, head and feet share the work.
//
// Eyes don't glide. They sit still, then jump in a few hundredths of a second (a saccade),
// and the head follows later and more slowly. While the head turns, the eyes turn back in
// their sockets, so they stay on what they look at. Small looks move only the eyes.
// Nobody stares: talking people look away to think, listening people look at your eyes,
// your mouth, your other eye.
//
// Angles in degrees, from straight ahead of the body: `side` to the person's own left, `up`.
// No Babylon in here.
// ─────────────────────────────────────────────────────────────────────────────

import { EYES } from "../config/faceData";
import { clamp } from "../core/math";
import { between, Spring, Wander, type Chance } from "./random";

export interface Angles {
  side: number;
  up: number;
}
export interface Watched extends Angles {
  /** Meters. The closer a face is, the farther apart its eyes are. */
  distance: number;
}
/** What they're doing with their eyes. */
export type Attention = "alone" | "listening" | "talking" | "thinking";

export class Gaze {
  /** Where the eyes point, from the body. */
  readonly aim: Angles = { side: 0, up: 0 };
  /** What the head adds to the animation. */
  readonly head: Angles = { side: 0, up: 0 };
  /** A big jump just happened: a good moment to blink. */
  jumped = false;
  isAway = false;

  private from: Angles = { side: 0, up: 0 };
  private jump = 1;
  private jumpTime = 0.05;
  private spot: Angles = { side: 0, up: 0 };
  private look: Angles = { side: 0, up: 0 };
  private untilSwitch = 1;
  private untilSpot = 0.5;
  private headSide = new Spring();
  private headUp = new Spring();
  private slack = 0;
  private driftSide: Wander;
  private driftUp: Wander;

  constructor(private readonly chance: Chance) {
    this.driftSide = new Wander(chance, 0.35);
    this.driftUp = new Wander(chance, 0.4);
    this.slack = between(chance, 0.85, 1.1);
  }

  /**
   * @param you the face to look at, or null when nobody's there
   * @param contact how much eye contact, 1 is usual
   */
  update(dt: number, you: Watched | null, attention: Attention, contact = 1): void {
    const { chance } = this;
    this.jumped = false;
    this.untilSwitch -= dt;
    this.untilSpot -= dt;
    if (this.untilSwitch <= 0) this.turnAway(!this.isAway && !(attention === "thinking"), attention, contact);

    // Exactly where: on a face, its eyes and mouth in turn. Elsewhere, whatever is there.
    if (this.untilSpot <= 0) {
      this.untilSpot = between(chance, 0.35, 1.7);
      const eyes = you ? clamp(1.9 / Math.max(0.6, you.distance), 0.2, 2.6) : 1.5;
      const which = chance();
      this.spot = this.isAway || !you ? { side: between(chance, -2.2, 2.2), up: between(chance, -1.4, 1.4) } : which < 0.42 ? { side: eyes, up: 0 } : which < 0.82 ? { side: -eyes, up: 0 } : { side: 0, up: -eyes * 1.7 };
    }
    const base = !you ? this.look : this.isAway ? { side: you.side + this.look.side, up: you.up + this.look.up } : you;
    const goal = { side: base.side + this.spot.side, up: clamp(base.up + this.spot.up, -34, 30) };

    // Following something slowly is smooth. Anything else is a jump.
    const { aim } = this;
    if (this.jump >= 1) {
      const far = Math.hypot(goal.side - aim.side, goal.up - aim.up);
      if (far > 0.9) {
        this.from = { ...aim };
        this.jump = 0;
        this.jumpTime = 0.022 + 0.0024 * Math.min(far, 45);
        this.jumped = far > 14;
      } else {
        const t = 1 - Math.exp(-9 * dt);
        aim.side += (goal.side - aim.side) * t;
        aim.up += (goal.up - aim.up) * t;
      }
    }
    if (this.jump < 1) {
      this.jump = Math.min(1, this.jump + dt / this.jumpTime);
      const t = this.jump * this.jump * (3 - 2 * this.jump);
      aim.side = this.from.side + (goal.side - this.from.side) * t;
      aim.up = this.from.up + (goal.up - this.from.up) * t;
    }

    // The head: later, slower, and only as far as it needs to.
    const share = (angle: number, free: number, most: number) => Math.sign(angle) * Math.min(most, Math.max(0, Math.abs(angle) - free) * EYES.headShare * this.slack + Math.max(0, Math.abs(angle) - free - 24) * 0.32);
    // A glance away is for the eyes. The head stays with you.
    const stay = this.isAway && you ? 0.45 : 1;
    this.head.side = this.headSide.step(share(goal.side * stay + (1 - stay) * (you?.side ?? 0), EYES.headFrom, EYES.headMost), 0.62, dt);
    this.head.up = this.headUp.step(share(goal.up, 5, 26), 0.7, dt);
  }

  /** Where the eyes turn in their sockets, given which way the face points now. Fixations tremble a little. */
  inSocket(dt: number, face: Angles): Angles {
    const { side, up, down } = EYES.most;
    return {
      side: clamp(this.aim.side - face.side + this.driftSide.step(dt) * 0.22, -side, side),
      up: clamp(this.aim.up - face.up + this.driftUp.step(dt) * 0.18, -down, up),
    };
  }

  /** Look somewhere else for a moment, or back at you. */
  turnAway(away: boolean, attention: Attention, contact = 1): void {
    const { chance } = this;
    const [at, off] = attention === "alone" ? [EYES.alone.at, EYES.alone.away] : attention === "listening" ? [EYES.listening.at, EYES.listening.away] : [EYES.talking.at, EYES.talking.away];
    this.isAway = away || attention === "thinking";
    this.untilSwitch = this.isAway ? between(chance, off[0], off[1]) / Math.sqrt(contact) : between(chance, at[0], at[1]) * contact;
    this.untilSpot = 0;
    if (!this.isAway) return;
    const s = chance() < 0.5 ? -1 : 1;
    if (attention === "alone") this.look = { side: s * between(chance, 4, 48), up: between(chance, -14, 10) };
    // People remember upward and sideways, and feel downward.
    else this.look = { side: s * between(chance, 10, 24), up: chance() < 0.6 ? between(chance, 4, 14) : between(chance, -18, -8) };
  }

  /** The head is where the eyes left it: nothing to catch up on. */
  settle(you: Angles): void {
    this.aim.side = this.from.side = you.side;
    this.aim.up = this.from.up = you.up;
    this.jump = 1;
  }
}
