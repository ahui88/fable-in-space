// ─────────────────────────────────────────────────────────────────────────────
// DOGFIGHT — a battle in space, as rules only. No graphics, no sound, no keys.
//
// The ship always flies forward. You look somewhere, and it turns to follow. That's
// all the steering there is. Enemies take turns shooting, so there's always a gap.
// What happens is written down in `news`; the view turns that into bangs and lights.
// ─────────────────────────────────────────────────────────────────────────────

import { CRAFT, SHIP, SHOOTERS, SKY, type Craft, type CraftKind, type RadioCue } from "../config/flightData";
import { clamp, moveToward } from "../core/math";
import { add, dot, far, heading, lead, passes, rightOf, scale, size, sub, turnToward, unit, v, type V } from "./vec";

export interface ShipStats {
  hull: number;
  speed: number;
  damage: number;
  junk: number;
  /** Chance of a shot that hits twice as hard. */
  luck: number;
}
export interface Controls {
  /** Where the player looks. */
  yaw: number;
  pitch: number;
  /** -1..1: right, and faster. */
  slide: number;
  throttle: number;
  boost: boolean;
  fire: boolean;
  roll: boolean;
  junk: boolean;
  trash: boolean;
}

export interface Foe {
  id: number;
  kind: CraftKind;
  data: Craft;
  at: V;
  facing: V;
  health: number;
  /** Sits on this one, here. */
  on: Foe | null;
  place: V;
  /** Seconds until the next burst, shots left in this one. */
  wait: number;
  burst: number;
  nextShot: number;
  /** Flying away before the next attack. */
  away: number;
  goal: V;
  /** Nothing gets through yet. */
  sealed: boolean;
  sinceHit: number;
}
interface Shot {
  at: V;
  move: V;
  left: number;
  mine: boolean;
  damage: number;
}
interface Junk {
  at: V;
  facing: V;
  left: number;
  target: Foe | null;
}
export interface Rock {
  at: V;
  radius: number;
}
export type FlightNews =
  | { what: "shot" | "enemyShot" | "junk" | "roll" | "trash" | "hurt" | "crash" | "won" | "lost" | "wave" | "overheat" | "spark"; at: V }
  | { what: "boom"; at: V; radius: number }
  | { what: "radio"; cue: RadioCue; at: V };

export class Dogfight {
  readonly ship = {
    at: v(0, 0, 0), facing: v(0, 0, 1), move: v(0, 0, 0), speed: 40,
    hull: 100, shield: SHIP.shield.most, boost: 1, isBoosting: false, heat: 0, isHot: false,
    rolling: 0, rollWait: 0, rollSide: 1, junk: 2, junkWait: 0, trashWait: 0, sinceHit: 99, safe: 0, nextShot: 0,
  };
  foes: Foe[] = [];
  shots: Shot[] = [];
  junk: Junk[] = [];
  readonly rocks: Rock[] = [];
  news: FlightNews[] = [];
  wave = -1;
  state: "fighting" | "won" | "lost" = "fighting";
  time = 0;
  kills = 0;
  /** The enemy the junk launcher would go for. */
  locked: Foe | null = null;
  private untilWave = 1.2;
  private ids = 0;
  private said = new Set<string>();
  private sinceBehind = 0;

  /** @param random 0..1, so tests can repeat a battle */
  constructor(readonly waves: CraftKind[][], readonly stats: ShipStats, private readonly random: () => number = Math.random) {
    this.ship.hull = stats.hull;
    this.ship.junk = stats.junk;
    this.ship.speed = stats.speed;
    for (let i = 0; i < SKY.rocks; i++) {
      const a = (i / SKY.rocks) * Math.PI * 2 * 3.7;
      const d = 90 + random() * 270;
      this.rocks.push({ at: v(Math.cos(a) * d, (random() - 0.5) * 220, Math.sin(a) * d + 60), radius: 7 + random() ** 2 * 24 });
    }
    // Room to start in.
    for (const r of this.rocks) if (Math.hypot(r.at.x, r.at.y) < r.radius + 25 && r.at.z > -40 && r.at.z < 200) r.at.x += 120;
  }

  get foesLeft(): number {
    return this.foes.length;
  }

  /** For the bar at the top. */
  get boss(): { name: string; health: number; parts: number } | null {
    const b = this.foes.find((f) => f.data.style === "mother");
    if (!b) return null;
    return { name: b.data.name, health: b.health / b.data.health, parts: this.foes.filter((f) => f.on === b).length };
  }

  tick(dt: number, c: Controls): void {
    this.time += dt;
    if (this.state !== "fighting") return;
    this.fly(dt, c);
    this.shoot(dt, c);
    this.moveFoes(dt);
    this.moveShots(dt);
    this.moveJunk(dt);
    if (this.state !== "fighting") return;
    if (this.foes.length === 0) {
      this.untilWave -= dt;
      if (this.untilWave > 0) return;
      if (this.wave + 1 >= this.waves.length) return this.end("won");
      this.startWave(++this.wave);
    }
  }

  // ── You ───────────────────────────────────────────────────────────────────

  private fly(dt: number, c: Controls): void {
    const s = this.ship;
    const look = heading(c.yaw, c.pitch);
    s.isBoosting = c.boost && s.boost > (s.isBoosting ? 0 : SHIP.boost.least);
    s.boost = clamp(s.boost + (s.isBoosting ? -SHIP.boost.drain : SHIP.boost.refill) * dt, 0, 1);
    const pace = s.isBoosting ? SHIP.boost.factor : c.throttle > 0 ? 1 + (SHIP.fast - 1) * c.throttle : 1 + (1 - SHIP.slow) * c.throttle;
    s.speed = moveToward(s.speed, this.stats.speed * pace, this.stats.speed * 1.9 * dt);
    s.facing = turnToward(s.facing, look, SHIP.turn * (s.isBoosting ? 0.7 : 1) * dt);
    s.rollWait = Math.max(0, s.rollWait - dt);
    if (c.roll && s.rollWait <= 0) {
      s.rolling = SHIP.roll.time;
      s.rollWait = SHIP.roll.wait;
      s.rollSide = c.slide < 0 ? -1 : c.slide > 0 ? 1 : this.random() < 0.5 ? -1 : 1;
      this.tell("roll", s.at);
    }
    s.rolling = Math.max(0, s.rolling - dt);
    const slide = s.rolling > 0 ? s.rollSide * SHIP.roll.slide : c.slide * SHIP.slide;
    s.move = add(scale(s.facing, s.speed), rightOf(s.facing), slide);
    // Far out, space gently leads back to the fight.
    const out = size(s.at);
    if (out > SKY.edge) {
      s.move = add(s.move, scale(unit(s.at), -1), ((out - SKY.edge) / (SKY.wall - SKY.edge)) * (s.speed + 20));
      this.radio("edge", 8);
    }
    s.at = add(s.at, s.move, dt);
    s.safe = Math.max(0, s.safe - dt);
    for (const r of this.rocks) {
      const gap = far(r.at, s.at) - r.radius * 0.92 - SHIP.radius * 0.7;
      if (gap >= 0) continue;
      const out = unit(sub(s.at, r.at));
      s.at = add(s.at, out, -gap);
      // Slide along it instead of leaning on it.
      let along = sub(s.facing, scale(out, dot(s.facing, out)));
      if (size(along) < 0.2) along = rightOf(s.facing);
      s.at = add(s.at, unit(along), 30 * dt);
      if (s.safe > 0) continue;
      s.safe = SHIP.crash.safe;
      s.speed *= 0.5;
      this.tell("crash", s.at);
      this.radio("crash", 20);
      this.hurt(SHIP.crash.damage, true);
    }
    s.sinceHit += dt;
    if (s.sinceHit > SHIP.shield.wait) s.shield = Math.min(SHIP.shield.most, s.shield + SHIP.shield.perSecond * dt);
  }

  private shoot(dt: number, c: Controls): void {
    const s = this.ship;
    const g = SHIP.gun;
    const look = heading(c.yaw, c.pitch);
    s.nextShot = Math.max(0, s.nextShot - dt);
    if (c.fire && !s.isHot && s.nextShot <= 0) {
      s.nextShot = g.every;
      s.heat += g.heat;
      if (s.heat >= 1) {
        [s.heat, s.isHot] = [1, true];
        this.tell("overheat", s.at);
      }
      const goal = this.aimAt(look);
      const side = rightOf(s.facing);
      for (const k of [-1, 1]) {
        const from = add(add(s.at, side, k * 2.6), s.facing, 3);
        const lucky = this.random() < this.stats.luck ? 2 : 1;
        this.shots.push({ at: from, move: add(scale(unit(sub(goal, from)), g.speed), s.move, 0.3), left: g.life, mine: true, damage: (this.stats.damage / 2) * lucky });
      }
      this.tell("shot", s.at);
    } else if (!c.fire || s.isHot) {
      s.heat = Math.max(0, s.heat - (s.isHot ? g.coolHot : g.cool) * dt);
      if (s.isHot && s.heat <= 0.25) s.isHot = false;
    }

    const j = SHIP.junk;
    this.locked = this.nearest(look, j.angle, j.range);
    s.junkWait = s.junk >= this.stats.junk ? j.reload : s.junkWait - dt;
    if (s.junkWait <= 0) {
      s.junk++;
      s.junkWait = j.reload;
    }
    if (c.junk && s.junk > 0 && this.locked) {
      s.junk--;
      this.junk.push({ at: add(s.at, v(0, -2, 0)), facing: s.facing, left: j.life, target: this.locked });
      this.tell("junk", s.at);
    }

    s.trashWait = Math.max(0, s.trashWait - dt);
    if (c.trash && s.trashWait <= 0) {
      s.trashWait = SHIP.trash.wait;
      this.tell("trash", s.at);
      for (const f of [...this.foes]) if (far(f.at, s.at) < SHIP.trash.radius + f.data.radius) this.hit(f, SHIP.trash.damage);
      this.shots = this.shots.filter((x) => x.mine || far(x.at, s.at) > SHIP.trash.radius);
    }
  }

  /** Where the guns point: straight ahead, or ahead of an enemy near the crosshair. */
  aimAt(look: V): V {
    const { angle, range } = SHIP.help;
    const f = this.nearest(look, angle, range);
    if (!f) return add(this.ship.at, look, 400);
    // The ship's own speed is partly in the shots, so only the difference counts.
    return lead(this.ship.at, f.at, sub(this.moveOf(f), scale(this.ship.move, 0.3)), SHIP.gun.speed);
  }

  /** The enemy closest to where you look, within a cone. */
  private nearest(look: V, degrees: number, range: number): Foe | null {
    let best: Foe | null = null;
    let least = (degrees * Math.PI) / 180;
    for (const f of this.foes) {
      const to = sub(f.at, this.ship.at);
      const d = size(to);
      if (d > range || f.sealed) continue;
      const off = Math.acos(clamp(dot(unit(to), look), -1, 1)) - Math.asin(Math.min(0.9, f.data.radius / Math.max(d, 1))) * 0.7;
      if (off < least) [best, least] = [f, off];
    }
    return best;
  }

  private hurt(damage: number, evenRolling = false): void {
    const s = this.ship;
    if (this.state !== "fighting" || (s.rolling > 0 && !evenRolling)) return;
    s.sinceHit = 0;
    const kept = Math.min(s.shield, damage);
    s.shield -= kept;
    const before = s.hull;
    s.hull = Math.max(0, s.hull - (damage - kept));
    this.tell("hurt", s.at);
    if (before > this.stats.hull * 0.35 && s.hull <= this.stats.hull * 0.35) this.radio("low", 15);
    if (s.hull <= 0) this.end("lost");
  }

  // ── Them ──────────────────────────────────────────────────────────────────

  private startWave(n: number): void {
    this.untilWave = 2.2;
    this.tell("wave", this.ship.at);
    const yaw = Math.atan2(this.ship.facing.x, this.ship.facing.z);
    const count = this.waves[n].length;
    this.waves[n].forEach((kind, i) => {
      const a = yaw + (count > 1 ? (i / (count - 1) - 0.5) * 1.5 : 0);
      const at = add(this.ship.at, v(Math.sin(a), 0.1 * ((i % 3) - 1), Math.cos(a)), 260 + this.random() * 60);
      this.arrive(kind, at);
    });
    if (n === 0) this.radio("start", 0);
    const kinds = this.waves[n];
    const cue = (["contract", "agent", "notice"] as const).find((k) => kinds.includes(k));
    if (cue && !this.said.has(cue)) this.radio(cue, 0);
  }

  private arrive(kind: CraftKind, at: V, on: Foe | null = null, place = v(0, 0, 0)): Foe {
    const data = CRAFT[kind];
    const f: Foe = {
      id: this.ids++, kind, data, at, facing: unit(sub(this.ship.at, at)), health: data.health, on, place,
      wait: 1 + this.random() * 2, burst: 0, nextShot: 0, away: 0, goal: at, sealed: data.style === "mother", sinceHit: 9,
    };
    this.foes.push(f);
    if (data.style === "mother") for (const [x, y] of [[-15, 9], [15, 9], [-15, -11], [15, -11]]) this.arrive("clause", add(at, v(x, y, 0)), f, v(x, y, 3));
    return f;
  }

  moveOf(f: Foe): V {
    if (f.on) return this.moveOf(f.on);
    return scale(f.facing, f.data.speed * (f.data.style === "loop" && f.away > 0 ? 1.25 : 1));
  }

  private moveFoes(dt: number): void {
    const { ship } = this;
    let shooting = this.foes.filter((f) => f.burst > 0).length;
    let isChased = false;
    for (const f of [...this.foes]) {
      if (f.health <= 0) continue;
      const { data } = f;
      const to = sub(ship.at, f.at);
      const d = size(to);
      f.sinceHit += dt;
      if (f.on) {
        // Mounted on the big one: moves and turns with it.
        const side = rightOf(f.on.facing);
        f.at = add(add(add(f.on.at, side, f.place.x), v(0, 1, 0), f.place.y), f.on.facing, f.place.z);
        f.facing = unit(to);
      } else {
        if (data.style === "ram") f.goal = add(ship.at, ship.move, Math.min(1.2, d / 140));
        else if (data.style === "loop") {
          f.away -= dt;
          if (f.away <= 0 && f.away > -9 && d > 55) f.goal = add(ship.at, ship.move, 0.4);
          else if (f.away <= 0) {
            // Close enough, or at it for too long: off to the side, then round again.
            f.away = 2.2 + this.random() * 1.6;
            const side = rightOf(f.facing);
            f.goal = add(add(ship.at, side, (this.random() < 0.5 ? -1 : 1) * (150 + this.random() * 90)), v((this.random() - 0.5) * 60, (this.random() - 0.4) * 120, (this.random() - 0.5) * 60));
          }
        } else if (data.style === "stand") f.goal = d > 210 ? ship.at : d < 120 ? add(f.at, to, -1) : add(f.at, rightOf(unit(to)), f.id % 2 ? 100 : -100);
        else f.goal = add(ship.at, v(0, 0, 0));
        let way = unit(sub(f.goal, f.at));
        for (const r of this.rocks) {
          const gap = sub(f.at, r.at);
          if (size(gap) < r.radius + 34) way = unit(add(way, unit(gap), 1.6)); // steer round rocks
        }
        for (const o of this.foes) if (o !== f && !o.on && far(o.at, f.at) < data.radius + o.data.radius + 10) way = unit(add(way, unit(sub(f.at, o.at)), 1.1));
        f.facing = turnToward(f.facing, way, data.turn * dt);
        if (!(data.style === "mother" && d < 170)) f.at = add(f.at, this.moveOf(f), dt);
      }
      if (d < data.radius + SHIP.radius) {
        if (data.style === "ram") this.kill(f, false);
        if (data.style === "ram" || ship.safe <= 0) this.hurt(data.ram);
        if (data.style !== "ram") ship.safe = SHIP.crash.safe;
        ship.at = add(ship.at, unit(to), data.radius + SHIP.radius - d); // nobody flies through anybody
        if (ship.rolling <= 0 && data.style === "loop") this.hit(f, 20);
        continue;
      }
      if (dot(unit(to), scale(ship.facing, 1)) > 0.8 && d < 130 && data.style === "loop" && f.away <= 0) isChased = true;

      const g = data.gun;
      if (!g || f.sealed) continue;
      f.wait -= dt;
      f.nextShot -= dt;
      const faces = f.on || data.style === "mother" || data.style === "stand" || dot(f.facing, unit(to)) > 0.985;
      if (f.burst === 0 && f.wait <= 0 && d < g.range && faces && shooting < SHOOTERS) {
        [f.burst, f.nextShot] = [g.burst, 0.35];
        shooting++;
      }
      if (f.burst > 0 && f.nextShot <= 0) {
        f.burst--;
        f.nextShot = 0.16;
        if (f.burst === 0) f.wait = g.every * (0.8 + this.random() * 0.5);
        // They lead you, but not perfectly: keep moving and most of it misses.
        const aim = unit(sub(lead(f.at, ship.at, scale(ship.move, 0.75 + this.random() * 0.35), g.speed), f.at));
        const side = rightOf(aim);
        for (const k of g.fan ? [-1, 0, 1] : [0]) {
          const dir = unit(add(aim, side, Math.tan((k * g.fan * Math.PI) / 180)));
          this.shots.push({ at: add(f.at, dir, data.radius * 0.8), move: scale(dir, g.speed), left: (g.range * 1.3) / g.speed, mine: false, damage: g.damage });
        }
        this.tell("enemyShot", f.at);
      }
    }
    this.sinceBehind = isChased ? this.sinceBehind + dt : 0;
    if (this.sinceBehind > 1.2) this.radio("behind", 14);
  }

  private hit(f: Foe, damage: number): void {
    if (f.sealed) return this.tell("spark", f.at);
    f.health -= damage;
    f.sinceHit = 0;
    if (f.health <= 0) this.kill(f, true);
    else if (f.data.style === "mother" && f.health < f.data.health * 0.5 && !this.said.has("helpers")) {
      this.said.add("helpers");
      for (const x of [-1, 0, 1]) this.arrive("notice", add(f.at, v(x * 30, 25, 0)));
      this.radio("notice", 0);
    }
  }

  private kill(f: Foe, byYou: boolean): void {
    if (!this.foes.includes(f)) return;
    f.health = 0;
    this.foes = this.foes.filter((x) => x !== f);
    this.news.push({ what: "boom", at: f.at, radius: f.data.radius });
    if (byYou) this.kills++;
    if (f.on && !this.foes.some((x) => x.on === f.on)) {
      f.on.sealed = false;
      this.radio("open", 0);
    } else if (byYou && this.random() < 0.35) this.radio("kill", 9);
    if (f.data.style === "mother") for (const x of [...this.foes]) this.kill(x, false);
  }

  // ── Things that fly ───────────────────────────────────────────────────────

  private moveShots(dt: number): void {
    for (const x of this.shots) {
      const before = x.at;
      x.at = add(x.at, x.move, dt);
      x.left -= dt;
      if (this.rocks.some((r) => passes(before, x.at, r.at, r.radius * 0.95))) x.left = 0;
      else if (x.mine) {
        const f = this.foes.find((o) => passes(before, x.at, o.at, o.data.radius + 1));
        if (!f) continue;
        x.left = 0;
        this.tell("spark", x.at);
        this.hit(f, x.damage);
      } else if (passes(before, x.at, this.ship.at, SHIP.radius)) {
        x.left = 0;
        this.hurt(x.damage);
      }
    }
    this.shots = this.shots.filter((x) => x.left > 0);
  }

  private moveJunk(dt: number): void {
    const j = SHIP.junk;
    for (const m of this.junk) {
      if (m.target && !this.foes.includes(m.target)) m.target = this.nearest(m.facing, 60, j.range);
      if (m.target) m.facing = turnToward(m.facing, unit(sub(m.target.at, m.at)), j.turn * dt);
      const before = m.at;
      m.at = add(m.at, m.facing, j.speed * dt);
      m.left -= dt;
      const f = this.foes.find((o) => passes(before, m.at, o.at, o.data.radius + 2));
      if (f) {
        m.left = 0;
        this.news.push({ what: "boom", at: m.at, radius: 2.5 });
        this.hit(f, j.damage);
      } else if (this.rocks.some((r) => far(r.at, m.at) < r.radius)) m.left = 0;
    }
    this.junk = this.junk.filter((m) => m.left > 0);
  }

  // ── Telling ───────────────────────────────────────────────────────────────

  private end(how: "won" | "lost"): void {
    this.state = how;
    this.tell(how, this.ship.at);
    if (how === "won") this.radio("won", 0);
  }

  private tell(what: Exclude<FlightNews["what"], "boom" | "radio">, at: V): void {
    this.news.push({ what, at });
  }

  private lastRadio = new Map<string, number>();
  /** @param again seconds before the same thing is said again */
  private radio(cue: RadioCue, again: number): void {
    if (this.time - (this.lastRadio.get(cue) ?? -99) < again) return;
    this.lastRadio.set(cue, this.time);
    this.said.add(cue);
    this.news.push({ what: "radio", cue, at: this.ship.at });
  }
}
