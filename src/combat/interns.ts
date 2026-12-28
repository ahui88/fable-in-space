// ─────────────────────────────────────────────────────────────────────────────
// INTERNS — where Delegation's two helpers stand, and which robot each of them
// picks (issue #57). They copy the hero's moves; the hits themselves go through
// CombatWorld. No drawing in here, and no physics: walls and floors are asked for.
// ─────────────────────────────────────────────────────────────────────────────

import { DELEGATION } from "../config/internData";
import { Vector3 } from "../core/babylon";
import { lerpAngle } from "../core/math";
import { flatDistance, yawTo } from "./targeting";
import { ALMOST_ZERO } from "./timers";

export interface Target {
  /** Feet. */
  readonly position: Vector3;
  readonly data: { readonly radius: number };
  readonly facing?: number;
  /** Is there a shield between it and somebody who stands there? */
  blocks?(from: Vector3): boolean;
}

export interface Intern<T> {
  /** -1: on the hero's left. 1: on his right. */
  readonly side: -1 | 1;
  readonly feet: Vector3;
  yaw: number;
  /** At the previous tick, to draw between two. */
  readonly prevFeet: Vector3;
  prevYaw: number;
  /** The robot he has stepped up to, for as long as this swing lasts. */
  target: T | null;
}

export class Interns<T extends Target> {
  crew: Intern<T>[] = [];
  secondsLeft = 0;

  get isOn(): boolean {
    return this.crew.length > 0;
  }

  /** They step out of the hero, one to each side. */
  call(feet: Vector3, yaw: number): void {
    this.secondsLeft = DELEGATION.seconds;
    this.crew = ([-1, 1] as const).map((side) => ({ side, feet: feet.clone(), yaw, prevFeet: feet.clone(), prevYaw: yaw, target: null }));
  }

  dismiss(): void {
    this.crew = [];
    this.secondsLeft = 0;
  }

  /** Where one of them walks along. */
  static place(feet: Vector3, yaw: number, side: number, isAiming = false): Vector3 {
    const { beside, behind } = isAiming ? DELEGATION.aiming : DELEGATION;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    return new Vector3(feet.x + cos * side * beside - sin * behind, feet.y, feet.z - sin * side * beside - cos * behind);
  }

  /**
   * A swing begins. Everybody gets a robot of his own if there are enough near him; if not, they help with the hero's.
   * @param heroes the robot the hero is swinging at
   */
  assign(feet: Vector3, yaw: number, targets: readonly T[], heroes: T | null): void {
    const taken = new Set<T | null>([heroes]);
    for (const i of this.crew) {
      const home = Interns.place(feet, yaw, i.side);
      const near = targets.filter((t) => flatDistance(home, t.position) - t.data.radius <= DELEGATION.reach);
      const best = (list: T[]) => list.sort((a, b) => flatDistance(home, a.position) - flatDistance(home, b.position))[0] ?? null;
      i.target = best(near.filter((t) => !taken.has(t))) ?? (heroes && near.includes(heroes) ? heroes : null);
      taken.add(i.target);
    }
  }

  /**
   * @param isSwinging the hero is in the middle of a swing
   * @param reach cuts a step short at a wall, and puts it on the floor
   * @returns whether their time ran out on this tick
   */
  tick(dt: number, feet: Vector3, yaw: number, isSwinging: boolean, isAiming: boolean, isHere: (t: T) => boolean, reach: (goal: Vector3) => Vector3): boolean {
    if (!this.isOn) return false;
    this.secondsLeft -= dt;
    if (this.secondsLeft <= ALMOST_ZERO) return true;
    for (const i of this.crew) {
      i.prevFeet.copyFrom(i.feet);
      i.prevYaw = i.yaw;
      if (!isSwinging || (i.target && !isHere(i.target))) i.target = null;
      const home = Interns.place(feet, yaw, i.side, isAiming);
      let goal = home;
      if (i.target) {
        const at = i.target.position;
        // Straight up to it. But a shield is something you walk around: made of light, that takes no time at all.
        const around = i.target.blocks?.(home) ?? false;
        const from = around ? (i.target.facing ?? 0) + Math.PI + i.side * 0.5 : flatDistance(at, home) > 0.1 ? yawTo(at, home) : yaw + Math.PI;
        const off = i.target.data.radius + DELEGATION.standOff;
        goal = new Vector3(at.x + Math.sin(from) * off, feet.y, at.z + Math.cos(from) * off);
      }
      Vector3.LerpToRef(i.feet, reach(goal), 1 - Math.exp(-(i.target ? 26 : 13) * dt), i.feet);
      const look = i.target && flatDistance(i.feet, i.target.position) > 0.1 ? yawTo(i.feet, i.target.position) : yaw;
      i.yaw = lerpAngle(i.yaw, look, 1 - Math.exp(-24 * dt));
    }
    return false;
  }

  /** Nothing moves during a freeze. */
  holdStill(): void {
    for (const i of this.crew) {
      i.prevFeet.copyFrom(i.feet);
      i.prevYaw = i.yaw;
    }
  }
}
