// ─────────────────────────────────────────────────────────────────────────────
// HERO ANIMATOR — decides which animation shows, and at which moment.
//
// Every tick it looks at what the hero is doing and answers with a "Shot": this
// clip at this second, plus maybe another clip for the upper body only (aiming
// while running, throwing a Gravity Well). It never plays anything by itself.
// A swing that is 40% through its windup always shows the pose of 40% windup,
// also during hit-stop, on a slow computer, or after you change the timing.
//
// No Babylon in here. heroModel.ts turns a Shot into bent arms and legs.
// ─────────────────────────────────────────────────────────────────────────────

import type { GunId } from "../config/gunData";
import { PARRY } from "../config/combatData";
import { HERO_ANIM as A, SWING_CLIPS, type Clip } from "../config/heroAnimData";
import type { BladePhase } from "../combat/blade";

/** The big things that take over the whole body. */
export type HeroAction =
  | { kind: "swing"; id: number; name: string; phase: BladePhase; progress: number }
  | { kind: "roll"; progress: number; backward: boolean }
  | { kind: "plunge" }
  /** @param seconds since the guard went up */
  | { kind: "parry"; seconds: number }
  /** @param seconds since landing */
  | { kind: "slam"; seconds: number }
  /** @param seconds since it began */
  | { kind: "emote"; clip: Clip; seconds: number }
  /** @param seconds since the knockout */
  | { kind: "down"; seconds: number };

/** What the fight looks like right now. Filled in by combat/heroFighter.ts. */
export interface FighterPose {
  action: HeroAction | null;
  /** 0..1: how brightly the blade burns (it brightens as a heavy charges). */
  bladePower: number;
  /** 1 = normal length. */
  bladeLength: number;
  /** Double damage: the gun glows gold. */
  boosted: boolean;
  gun: GunId;
  /** The blaster: 0 cold, 1 too hot. */
  heat: number;
  overheated: boolean;
  /** Seconds since these last happened. */
  sinceShot: number;
  sinceWell: number;
  sinceHurt: number;
  sinceParry: number;
}

export interface MoveInfo {
  onGround: boolean;
  /** Going up because of a jump, not because of a slope. */
  jumped: boolean;
  aiming: boolean;
  /** Not expecting a fight: stands with his arms down. */
  calm?: boolean;
  /** Horizontal speed in m/s, and its direction in radians to the right of where the hero faces. */
  speed: number;
  direction: number;
}

export interface Layer {
  clip: Clip;
  time: number;
  weight: number;
}

export interface Shot {
  /** Changes when a different move begins: time to blend. */
  key: string;
  /** Seconds that blend takes. */
  blend: number;
  /** Whole-body clips, mixed by weight. */
  body: Layer[];
  /** Replaces the body from the waist up. */
  upper: Layer | null;
  /** The upper body follows the crosshair up and down. */
  aims: boolean;
  /** Legs turned away from where the hero looks, in radians to the right (strafing). */
  legTurn: number;
  /** A landing, mixed in on top. */
  land: Layer | null;
  /** Seconds since the start, for measuring blends. */
  clock: number;
}

/** Clip seconds for a moment of a swing. */
export function swingTime(name: string, phase: BladePhase, progress: number): number {
  const { marks } = SWING_CLIPS[name];
  const i = phase === "windup" ? 0 : phase === "active" ? 1 : 2;
  return marks[i] + (marks[i + 1] - marks[i]) * progress;
}

/** Mix of walk, run and sprint for a speed, and how many meters one cycle covers at that mix. */
export function gaitMix(speed: number): { idle: number; weights: number[]; stride: number } {
  const g = A.gaits;
  const weights = g.map(() => 0);
  if (speed <= g[0].speed) {
    weights[0] = speed / g[0].speed;
    return { idle: 1 - weights[0], weights, stride: g[0].stride };
  }
  let i = 0;
  while (i < g.length - 2 && speed > g[i + 1].speed) i++;
  const t = Math.min(1, (speed - g[i].speed) / (g[i + 1].speed - g[i].speed));
  weights[i] = 1 - t;
  weights[i + 1] = t;
  return { idle: 0, weights, stride: g[i].stride * (1 - t) + g[i + 1].stride * t };
}

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

export class HeroAnimator {
  /** The poses at the last two ticks. Drawing happens between them. */
  shot: Shot;
  private previous: Shot;

  private clock = 0;
  private airTime = 0;
  private wasInAir = false;
  private airFrom = 0;
  private landLeft = 0;
  private landWeight = 0;
  /** 0..1 through one cycle of two steps. */
  private step = 0;
  private legTurn = 0;
  private backward = false;
  private idleTime = 0;

  /** @param length seconds a clip lasts */
  constructor(private readonly length: (clip: Clip) => number) {
    this.shot = this.previous = this.move({ onGround: true, jumped: false, aiming: false, speed: 0, direction: 0 }, 0);
  }

  tick(dt: number, move: MoveInfo, pose: FighterPose): void {
    this.clock += dt;
    this.previous = this.shot;
    this.watchTheGround(dt, move);
    const { action } = pose;
    let shot = action ? this.act(action) : null;
    if ((action?.kind === "swing" || action?.kind === "parry") && this.isInAir) {
      // Swinging in mid-air: the arms swing, the legs keep flying.
      const swing = (shot as Shot).body[0];
      shot = { ...(shot as Shot), key: `air ${(shot as Shot).key}`, body: this.fly(), upper: swing };
    }
    if (!shot) {
      shot = this.isInAir ? this.shotOf("air", A.blend.air, this.fly()) : this.move(move, dt);
      this.addUpperBody(shot, move, pose);
    }
    if (this.landLeft > 0 && !action) {
      const t = 1 - this.landLeft / A.land.seconds;
      shot.land = { clip: "JumpLand", time: A.land.from + (A.land.to - A.land.from) * t, weight: this.landWeight * (1 - t) };
    }
    this.shot = shot;
  }

  /** Gameplay is frozen (hit-stop): so is the pose. */
  holdStill(): void {
    this.previous = this.shot;
  }

  /** The pose to draw, partway from the previous tick to the latest. */
  between(alpha: number): Shot {
    const a = this.previous;
    const b = this.shot;
    if (a.key !== b.key || a === b) return b;
    const mid = (from: number, to: number) => from + (to - from) * alpha;
    const blend = (from: Layer | null, to: Layer | null): Layer | null => {
      if (!from || !to || from.clip !== to.clip) return to;
      let start = from.time;
      const length = this.length(to.clip);
      const looped = Math.abs(to.time - start) > length / 2;
      if (looped) start += to.time > start ? length : -length;
      const time = mid(start, to.time);
      return { clip: to.clip, time: looped ? (time + length) % length : time, weight: mid(from.weight, to.weight) };
    };
    return {
      ...b,
      body: b.body.map((l, i) => blend(a.body[i] ?? null, l) as Layer),
      upper: blend(a.upper, b.upper),
      land: blend(a.land, b.land),
      legTurn: a.legTurn + wrap(b.legTurn - a.legTurn) * alpha,
      clock: mid(a.clock, b.clock),
    };
  }

  private get isInAir(): boolean {
    return this.wasInAir;
  }

  private shotOf(key: string, blend: number, body: Layer[]): Shot {
    return { key, blend, body, upper: null, aims: false, legTurn: 0, land: null, clock: this.clock };
  }

  private one(clip: Clip, time: number): Layer[] {
    return [{ clip, time: Math.max(0, Math.min(time, this.length(clip))), weight: 1 }];
  }

  private act(a: HeroAction): Shot {
    switch (a.kind) {
      case "swing":
        return this.shotOf(`swing ${a.id} ${a.name}`, A.blend.swing, this.one(SWING_CLIPS[a.name].clip, swingTime(a.name, a.phase, a.progress)));
      case "roll": {
        const [from, to] = a.backward ? A.rollBack : A.roll;
        return this.shotOf("roll", A.blend.roll, this.one("Dodge", from + (to - from) * a.progress));
      }
      case "plunge":
        return this.shotOf("plunge", A.blend.plunge, this.one(A.plunge.clip, A.plunge.fall));
      case "slam": {
        const { fall, hit, hitTime, end } = A.plunge;
        const time = a.seconds < hitTime ? fall + ((hit - fall) * a.seconds) / hitTime : Math.min(end, hit + a.seconds - hitTime);
        return this.shotOf("slam", A.blend.slam, this.one(A.plunge.clip, time));
      }
      case "parry": {
        const missedFor = a.seconds - PARRY.window;
        return this.shotOf("parry", A.blend.parry, this.one("Block", missedFor < 0 ? A.parry.up + a.seconds : A.parry.lower + missedFor));
      }
      case "emote":
        return this.shotOf(`emote ${a.clip}`, 0.25, this.one(a.clip, a.seconds % this.length(a.clip)));
      case "down":
        return this.shotOf("down", A.blend.down, this.one("Death", a.seconds));
    }
  }

  private watchTheGround(dt: number, m: MoveInfo): void {
    if (m.onGround) {
      if (this.wasInAir && this.airTime >= A.land.minAirTime) {
        this.landLeft = A.land.seconds;
        this.landWeight = m.speed > 1 ? A.land.moving : A.land.standing;
      }
      this.airTime = 0;
      this.wasInAir = false;
    } else {
      if (this.airTime === 0) this.airFrom = m.jumped ? A.jump.from : A.jump.ledge;
      this.airTime += dt;
      if (m.jumped || this.airTime > A.airGrace) this.wasInAir = true;
    }
    this.landLeft = Math.max(0, this.landLeft - dt);
  }

  private fly(): Layer[] {
    const time = this.airFrom + this.airTime;
    const start = this.length("JumpStart");
    return time < start ? this.one("JumpStart", time) : this.one("JumpLoop", (time - start) % this.length("JumpLoop"));
  }

  /** Standing, walking, running and sprinting. The steps follow the ground covered, so feet don't slide. */
  private move(m: MoveInfo, dt: number): Shot {
    const { idle, weights, stride } = gaitMix(m.speed);
    const still: Clip = m.calm ? "Stand" : "Idle";
    this.idleTime = (this.idleTime + dt) % (this.length(still) * 60);

    // Aiming: the hero looks at the crosshair while walking anywhere. Turn only the legs,
    // and walk backward when that's the shorter turn.
    let turn = 0;
    if (m.aiming && m.speed > 0.3) {
      const angle = wrap(m.direction);
      const limit = this.backward ? 1.45 : 1.75; // a little in between, or sideways steps would flicker
      this.backward = Math.abs(angle) > limit;
      turn = this.backward ? wrap(angle + Math.PI) : angle;
    } else if (!m.aiming) this.backward = false;
    this.legTurn += (turn - this.legTurn) * (1 - Math.exp(-14 * dt));

    const forward = this.backward ? -1 : 1;
    this.step = (this.step + (forward * m.speed * dt) / stride + 1) % 1;
    const body: Layer[] = [{ clip: m.aiming ? "Aim" : still, time: m.aiming ? 0 : this.idleTime % this.length(still), weight: idle }];
    A.gaits.forEach((g, i) => body.push({ clip: g.clip, time: this.step * this.length(g.clip), weight: weights[i] }));
    const shot = this.shotOf(m.aiming ? "aim" : m.calm ? "calm" : "move", m.calm ? 0.3 : A.blend.move, body);
    shot.legTurn = this.legTurn;
    return shot;
  }

  /** Aiming, throwing the power and flinching: from the waist up, whatever the legs do. */
  private addUpperBody(shot: Shot, m: MoveInfo, p: FighterPose): void {
    if (p.sinceParry < A.parry.parriedTime) shot.upper = { clip: "Block", time: A.parry.up + 0.1 + p.sinceParry, weight: 1 };
    else if (p.sinceWell < A.castTime && p.sinceShot > p.sinceWell) shot.upper = { clip: "Cast", time: p.sinceWell, weight: 1 };
    else if (m.aiming) {
      const kick = p.sinceShot < this.length("Shoot");
      shot.upper = { clip: kick ? "Shoot" : "Aim", time: kick ? p.sinceShot : 0, weight: 1 };
      shot.aims = true;
    } else if (p.sinceHurt < A.hurtTime) shot.upper = { clip: "Hurt", time: p.sinceHurt, weight: 0.85 };
    if (!shot.upper) return;
    const name = shot.aims ? "aim" : shot.upper.clip;
    if (shot.key !== name) shot.key += `+${name}`;
    shot.blend = A.blend.upper;
  }
}
