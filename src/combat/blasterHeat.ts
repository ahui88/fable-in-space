// BLASTER HEAT (issue #5) — decides when a shot may be fired.
// Heat builds with every shot and cools after a short pause. Hit 100% and the
// blaster locks up for a moment. Then you can fire again, but it's still hot, so
// the next overheat is only a few shots away unless you let it cool.

import { BLASTER } from "../config/combatData";
import type { Gun } from "../config/gunData";
import { ALMOST_ZERO } from "./timers";

export interface BlasterHeatOptions {
  shotsPerSecond: number;
  heat: { perShot: number; coolPerSecond: number; coolDelay: number; overheatTime: number; heatAfterOverheat: number };
}

export const heatOf = (gun: Gun): BlasterHeatOptions => ({ shotsPerSecond: gun.shotsPerSecond, heat: { ...BLASTER.heat, perShot: gun.heat } });

export class BlasterHeat {
  /** 0 (cold) to 1 (overheated). */
  heat = 0;
  /** Multiplies the heat of each shot (an upgrade lowers it). */
  shotHeat = 1;
  private untilNextShot = 0;
  private sinceShot = Infinity;
  private lockedLeft = 0;

  constructor(private readonly o: BlasterHeatOptions) {}

  get isOverheated(): boolean {
    return this.lockedLeft > ALMOST_ZERO;
  }

  /** Call once per tick. @returns true if a shot is fired on this tick. */
  tick(dt: number, trigger: boolean): boolean {
    this.untilNextShot = Math.max(0, this.untilNextShot - dt);
    this.sinceShot += dt;

    if (this.isOverheated) {
      this.lockedLeft = Math.max(0, this.lockedLeft - dt);
      const { overheatTime, heatAfterOverheat } = this.o.heat;
      this.heat = heatAfterOverheat + (1 - heatAfterOverheat) * (this.lockedLeft / overheatTime);
      if (this.isOverheated) return false;
    } else if (this.sinceShot > this.o.heat.coolDelay + ALMOST_ZERO) {
      this.heat = Math.max(0, this.heat - this.o.heat.coolPerSecond * dt);
    }

    if (!trigger || this.untilNextShot > ALMOST_ZERO) return false;
    this.untilNextShot = 1 / this.o.shotsPerSecond;
    this.sinceShot = 0;
    this.heat += this.o.heat.perShot * this.shotHeat;
    if (this.heat >= 1 - ALMOST_ZERO) {
      this.heat = 1;
      this.lockedLeft = this.o.heat.overheatTime;
    }
    return true;
  }

  reset(): void {
    this.heat = 0;
    this.untilNextShot = 0;
    this.sinceShot = Infinity;
    this.lockedLeft = 0;
  }
}
