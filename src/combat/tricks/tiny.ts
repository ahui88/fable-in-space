// TINY — armor all over. But he can fly, nobody has ever told him he shouldn't, and what
// he flies with is very thin.

import { MOVES, TINY } from "../../config/trickData";
import { Color3, Vector3 } from "../../core/babylon";
import { LAYER } from "../../core/physics";
import type { Enemy } from "../../enemies/enemy";
import { PURPLE, Shadow, Wings } from "../../fx/trickKit";
import { flatDistance, yawTo } from "../targeting";
import { heading, Trick, type TrickHit, type TrickWorld } from "./trick";

type Phase = "ground" | "rise" | "hover" | "aim" | "dive" | "rest";

export class Tiny extends Trick {
  private phase: Phase = "ground";
  private left = 2.5;
  private shots = 0;
  private dives = 0;
  private floor = 0;
  private side = 1;
  private target = new Vector3();
  private readonly wings: Wings;
  private readonly shadow: Shadow;

  constructor(w: TrickWorld, ones: Enemy[]) {
    super("tiny", w, ones);
    this.wings = new Wings(this.kit, ones[0].anchor);
    this.shadow = new Shadow(this.kit, MOVES.dive.shockwave);
  }

  private get isUp(): boolean {
    return this.phase === "rise" || this.phase === "hover" || this.phase === "aim";
  }

  protected think(dt: number): void {
    const e = this.ones[0];
    if (this.isOpen(e)) return;
    this.left -= dt;
    const feet = this.w.heroFeet;
    const up = (speed: number): number => Math.max(-speed, Math.min(speed, (this.floor + TINY.height - e.position.y) * 4));
    switch (this.phase) {
      case "ground":
        e.orders = this.left < 0 ? { attack: null } : {};
        if (this.left > 0 || e.brain.state !== "chase" || this.w.heroIsDown || !this.hasRoom(e)) return;
        this.floor = e.position.y;
        this.dives = this.isLate(e) ? 2 : 1;
        this.shots = 0;
        this.go("rise", TINY.rise);
        this.w.sound("danger");
        e.act = "fly";
        return;
      case "rise":
        e.orders = { attack: null, drive: new Vector3(0, up(5), 0) };
        if (this.left <= 0) this.go("hover", TINY.hover);
        return;
      case "hover": {
        // Around the hero, out of the blade's reach, in plain sight.
        const yaw = yawTo(feet, e.position);
        const gap = flatDistance(feet, e.position) - TINY.keep;
        let move = heading(yaw + (Math.PI / 2) * this.side).scale(3.2).addInPlace(heading(yaw).scale(-Math.max(-3, Math.min(3, gap * 1.5))));
        if (!this.w.rays.isClear(e.center, e.center.add(move.scale(0.5)), LAYER.world)) {
          this.side = -this.side;
          move = Vector3.Zero();
        }
        e.orders = { attack: null, drive: move.addInPlaceFromFloats(0, up(3) + Math.sin(this.time * 5) * 0.5, 0) };
        if (this.left > 0) return;
        this.aim(e);
        return;
      }
      case "aim": {
        // His shadow waits for him. He glides over it.
        const way = this.target.subtract(e.position);
        way.y = 0;
        const need = way.length() / Math.max(0.15, this.left);
        e.orders = { attack: null, drive: (way.length() > 0.05 ? way.normalize().scale(Math.min(14, need)) : way).addInPlaceFromFloats(0, up(3), 0) };
        if (this.left <= 0) {
          this.go("dive", 0.6);
          this.w.sound("heavySwing");
        }
        return;
      }
      case "dive": {
        const way = this.target.subtract(e.position);
        way.y = 0;
        e.orders = { attack: null, drive: way.scale(6).addInPlaceFromFloats(0, -TINY.diveSpeed, 0) };
        if (e.position.y > this.target.y + 0.25 && this.left > 0) return;
        this.w.slam(e, MOVES.dive, MOVES.dive.shockwave);
        this.dives--;
        if (this.dives > 0) {
          this.shots = 0;
          this.go("rise", 0.55);
          return;
        }
        e.act = null;
        this.go("rest", TINY.rest);
        return;
      }
      case "rest":
        e.orders = { attack: null, drive: undefined, goTo: e.position.clone() };
        if (this.left <= 0) this.go("ground", TINY.ground);
    }
  }

  private aim(e: Enemy): void {
    this.target = this.w.heroFeet.clone();
    const below = this.w.rays.cast(this.target.add(new Vector3(0, 0.5, 0)), this.target.add(new Vector3(0, -3, 0)), LAYER.world);
    this.target.y = below ? below.point.y : this.floor;
    this.go("aim", TINY.shadow);
    this.w.sound("danger");
    this.w.fx.burst(e.center, PURPLE, 8, 4);
  }

  private hasRoom(e: Enemy): boolean {
    return this.w.rays.isClear(e.center, e.center.add(new Vector3(0, TINY.height + 1, 0)), LAYER.world);
  }

  private go(phase: Phase, seconds: number): void {
    this.phase = phase;
    this.left = seconds;
  }

  protected refuses(e: Enemy, hit: TrickHit): boolean {
    if (!this.isUp || hit.byIntern || hit.how === "well") return true;
    this.shots += hit.how === "blade" ? 2 : hit.worth;
    this.w.sound("hit");
    this.w.fx.burst(e.center.addInPlaceFromFloats(0, 0.5, 0), new Color3(0.62, 0.8, 0.72), 6, 5);
    e.flash();
    if (this.shots < TINY.shots - 1e-6) {
      this.w.word(e.center.addInPlaceFromFloats(0, e.data.height / 2 + 0.2, 0), "OW, MY WINGS");
      return false;
    }
    this.go("ground", TINY.ground); // and down he goes
    this.open(e);
    e.act = "onBack";
    return false;
  }

  /** It makes no difference to him who wants to help. */
  protected draw(dt: number): void {
    const e = this.ones[0];
    this.wings.update(dt, !!e && this.isUp && !this.isOpen(e));
    const t = this.phase === "aim" ? 1 - Math.max(0, this.left) / TINY.shadow : this.phase === "dive" ? 1 : null;
    this.shadow.update(t === null || !e || this.isOpen(e) ? null : this.target, t ?? 0);
  }

  get aimSpots(): Vector3[] | null {
    const e = this.ones[0];
    return e && this.isUp ? [e.center.addInPlaceFromFloats(0, 0.3, 0)] : null;
  }
}
