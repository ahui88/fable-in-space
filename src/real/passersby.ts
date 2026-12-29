// PASSERS-BY — people of the town who have somewhere to be. They walk up one side of the street and down the other,
// until there's a fight: then nerves.ts decides, and this file takes them there.
import type { Look } from "../config/looks";
import { CRATE, OBSTACLES, PACE, type Standing } from "../config/townReactionData";
import { isOnFloor, STRAW } from "../config/townData";
import type { Feeling } from "../config/faceData";
import { MeshBuilder, StandardMaterial, Color3, Vector3, type Mesh, type Scene } from "../core/babylon";
import { Figure, type Move } from "../people/crowd";
import { Hideouts, Nerves, type Spot2, type Wish } from "../people/nerves";
import type { PeopleModels } from "../people/peopleModels";
import { Performer } from "../people/performer";
import { realLook } from "./look";

/** Two lanes, one inside the other, walked in opposite directions. */
const LANES = [{ x: 2.75, from: -21.5, to: -2.6, way: 1 }, { x: 1.35, from: -20.6, to: -3.4, way: -1 }];
const WALKERS: { name: string; lane: number; start: number; pace: number; woman: boolean; until: number }[] = [
  { name: "walker1", lane: 0, start: 0.05, pace: 1, woman: false, until: 24 },
  { name: "walker2", lane: 1, start: 0.3, pace: 0.96, woman: true, until: 21 },
  { name: "walker3", lane: 0, start: 0.62, pace: 0.94, woman: false, until: 22 },
  { name: "walker4", lane: 1, start: 0.8, pace: 1.05, woman: true, until: 20.5 },
  { name: "walker5", lane: 0, start: 0.36, pace: 1.04, woman: false, until: 24 },
];
/** The left side of the street makes room for a stack of crates: how far aside each lane goes. */
const AROUND = { z: -19, long: 1.7, aside: [0.95, 0.45] };
/** Seconds to start or stop. */
const SOFT = 0.45;
/** How fast they turn, radians per second, and how fast they get up to speed, meters per second per second. */
const TURN = { walk: 4, run: 12 };
const PUSH = 11;
/** Farther than this a face is a few pixels. */
const FACE = 11;
const FEELS: Partial<Record<Move, Feeling>> = { Run: "shocked", Cower: "worried", Peek: "worried", Nervous: "worried", HandsUp: "shocked", Cheer: "laugh", Clap: "happy", Film: "happy", Stand: "shocked" };

/** What's going on in the street. */
export interface Street {
  hero: Vector3;
  camera: Vector3;
  /** Where the camera looks. */
  ahead: Vector3;
  foes: readonly Spot2[];
  /** People with names. They don't step aside. */
  folk: readonly Spot2[];
  /** A fight, or shots. */
  danger: boolean;
  /** All of it behind the shut gate. */
  isYard: boolean;
  /** The hero just finished one off. */
  scored: boolean;
  standing: Standing;
  /** The Company's board, if it's up. */
  sign: Spot2 | null;
}

interface Walker {
  figure: Figure;
  actor: Performer;
  nerves: Nerves;
  woman: boolean;
  lane: number;
  /** Meters along the lane. */
  at: number;
  pace: number;
  go: number;
  until: number;
  yaw: number;
  speed: number;
  /** The way they're on, and how far along it they are. */
  path: Spot2[] | null;
  step: number;
  phone: Mesh | null;
  /** Out and about. Null: nobody has looked yet. */
  isOut: boolean | null;
  feels: Feeling | null;
}

export class Passersby {
  readonly walkers: Walker[] = [];
  readonly hideouts = new Hideouts();

  constructor(private readonly people: PeopleModels) {
    for (const w of WALKERS) {
      const look: Look = { loose: true, body: w.woman ? "woman" : "man", skin: "#c98f6b", hair: "buzzed", hairColor: "#3a2a20", build: -0.6, age: 0, shirt: "#6a6a70", trousers: "#3c3a44", gloves: null, boots: "#2a2622", trim: "#2a2622", extras: [] };
      const figure = new Figure(people, look, w.name);
      figure.play("Walk");
      figure.root.setEnabled(false);
      const at = w.start * around(w.lane);
      const [x, z, yaw] = place(w.lane, at);
      figure.root.position.set(x, 0, z);
      this.walkers.push({ figure, actor: new Performer(w.name), nerves: new Nerves(this.hideouts), woman: w.woman, lane: w.lane, at, pace: w.pace, go: 1, until: w.until, yaw, speed: 0, path: null, step: 0, phone: null, isOut: null, feels: null });
    }
  }

  update(dt: number, isHere: boolean, hour: number, street: Street): void {
    const { hero } = street;
    for (const w of this.walkers) {
      const { root } = w.figure;
      const isThere = w.figure.real?.isReady === true && isHere && realLook.on;
      // They go home and come out when nobody is looking.
      const wants = hour > 5.8 && hour < w.until;
      if (!isThere) w.isOut = null;
      else if (w.isOut === null || (w.isOut !== wants && w.nerves.isCalm && isUnseen(root.position, street))) w.isOut = wants;
      const shows = isThere && w.isOut === true;
      root.setEnabled(shows);
      if (!shows) {
        if (!w.nerves.isCalm) w.nerves.reset();
        w.path = null;
        w.phone?.setEnabled(false);
        const [x, z, yaw] = place(w.lane, w.at); // back on their way before anybody sees them again
        root.position.set(x, 0, z);
        w.yaw = yaw;
        continue;
      }
      const at = root.position;
      const arrived = w.path !== null && w.step >= w.path.length;
      const wish = w.nerves.update(dt, { at, hero, foes: street.foes, danger: street.danger, isYard: street.isYard, standing: street.standing, scored: street.scored, arrived }, () => this.backTo(w));
      if (w.nerves.isCalm) this.stroll(dt, w, hero);
      else this.hurry(dt, w, wish, street);
      const floor = isOnFloor(at.x, at.z) ? STRAW.floor : 0;
      at.y += Math.max(-1.6 * dt, Math.min(1.6 * dt, floor - at.y));
      root.rotation.y = w.yaw;
      this.perform(dt, w, wish, street);
    }
  }

  /** An ordinary day. */
  private stroll(dt: number, w: Walker, hero: Vector3): void {
    const [x, z, yaw] = place(w.lane, w.at);
    // Somebody in the way? Wait. Him again? Walk on when he moves.
    const ahead = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const blocks = (px: number, pz: number, far: number) => {
      const [dx, dz] = [px - x, pz - z];
      const along = dx * ahead.x + dz * ahead.z;
      return along > 0 && along < far && Math.abs(dx * ahead.z - dz * ahead.x) < 0.55;
    };
    const isBlocked = blocks(hero.x, hero.z, 1.5) || this.walkers.some((o) => o !== w && o.figure.root.isEnabled() && blocks(o.figure.root.position.x, o.figure.root.position.z, o.lane === w.lane ? 1.7 : 1.1));
    w.go = Math.max(0, Math.min(1, w.go + ((isBlocked ? -1 : 1) * dt) / SOFT));
    w.at = (w.at + w.pace * PACE[w.woman ? "woman" : "man"].walk * w.go * dt) % around(w.lane);
    const { position } = w.figure.root;
    // Coming back from somewhere, they ease onto their way.
    const ease = 1 - Math.exp(-6 * dt);
    const off = Math.hypot(x - position.x, z - position.z);
    if (off > 0.05) position.set(position.x + (x - position.x) * ease, position.y, position.z + (z - position.z) * ease);
    else position.set(x, position.y, z);
    w.yaw = turn(w.yaw, yaw, TURN.walk * dt);
    w.figure.play(w.go < 0.35 ? "Stand" : "Walk");
    w.path = null;
    w.speed = w.go * w.pace * PACE[w.woman ? "woman" : "man"].walk;
  }

  /** Somewhere else, now. */
  private hurry(dt: number, w: Walker, wish: Wish, street: Street): void {
    const { position } = w.figure.root;
    if (wish.path !== w.path) {
      w.path = wish.path;
      w.step = 0;
    }
    const goal = w.path?.[w.step];
    if (!goal) {
      w.speed = 0;
      if (wish.look) w.yaw = turn(w.yaw, Math.atan2(wish.look.x - position.x, wish.look.z - position.z), 5 * dt);
      w.figure.play(wish.move);
      return;
    }
    const isLast = w.step === (w.path as Spot2[]).length - 1;
    const left = Math.hypot(goal.x - position.x, goal.z - position.z);
    const most = PACE[w.woman ? "woman" : "man"][wish.runs ? "run" : "walk"];
    // Indoors nobody sprints.
    const isIn = isOnFloor(position.x, position.z);
    // One after the other through a door
    const waits = isIn && this.walkers.some((o) => {
      const p = o.figure.root.position;
      const [dx, dz] = [p.x - position.x, p.z - position.z];
      const near = Math.hypot(dx, dz);
      return o !== w && o.figure.root.isEnabled() && near < 0.8 && near > 0.01 && isOnFloor(p.x, p.z) && o.speed > 0.05 && Math.cos(o.yaw - w.yaw) > 0.2 && (dx * Math.sin(w.yaw) + dz * Math.cos(w.yaw)) / near > 0.3;
    });
    const wants = waits ? 0 : Math.min(most, isIn && wish.runs ? 3 : most, isLast ? 0.9 + left * 3.2 : most);
    const way = steer(position, goal, left, [...(isIn ? [] : this.walkers).filter((o) => o !== w && o.figure.root.isEnabled()).map((o): [number, number, number] => [o.figure.root.position.x, o.figure.root.position.z, 0.4]), ...(isIn ? [] : OBSTACLES), ...(isIn ? [] : street.folk).map((f): [number, number, number] => [f.x, f.z, 0.5]), ...street.foes.map((f): [number, number, number] => [f.x, f.z, 1.1]), [street.hero.x, street.hero.z, 0.6], ...(street.sign ? [[street.sign.x, street.sign.z, 1] as [number, number, number]] : [])]);
    w.yaw = turn(w.yaw, way, TURN[wish.runs ? "run" : "walk"] * dt);
    const off = Math.abs(Math.atan2(Math.sin(way - w.yaw), Math.cos(way - w.yaw)));
    w.speed += Math.max(-PUSH * 2 * dt, Math.min(PUSH * dt, wants * Math.max(0.12, Math.cos(Math.min(off, 1.5))) - w.speed));
    const step = Math.min(w.speed * dt, left);
    // Near the goal they go straight there, or they'd circle around it.
    const direct = Math.atan2(goal.x - position.x, goal.z - position.z);
    const heading = left < 0.6 ? direct : w.yaw;
    position.x += Math.sin(heading) * step;
    position.z += Math.cos(heading) * step;
    if (left - step < (isLast ? 0.08 : 0.35)) w.step++;
    w.figure.play(wish.move);
  }

  /** Where they join their lane again: a little ahead of the nearest point. */
  private backTo(w: Walker): Spot2 {
    const { position } = w.figure.root;
    let [best, least] = [w.at, Infinity];
    for (let s = 0; s < around(w.lane); s += 0.5) {
      const [x, z] = place(w.lane, s);
      const far = Math.hypot(x - position.x, z - position.z);
      if (far < least && OBSTACLES.every(([a, b, r]) => Math.hypot(x - a, z - b) > r + 0.3)) [best, least] = [s, far];
    }
    w.at = (best + 2) % around(w.lane);
    // Not where somebody else walks already: they'd go on as one
    const long = around(w.lane);
    for (let i = 0; i < 4 && this.walkers.some((o) => o !== w && o.lane === w.lane && o.isOut && Math.abs(((o.at - w.at + 1.5 * long) % long) - long / 2) < 1.8); i++) w.at = (w.at + 2) % long;
    const [x, z] = place(w.lane, w.at);
    w.go = 1;
    return { x, z };
  }

  /** Eyes, face, and the phone. */
  private perform(dt: number, w: Walker, wish: Wish, street: Street): void {
    const { root } = w.figure;
    const far = Vector3.Distance(street.camera, root.position);
    if (far > 45) return;
    const calm = w.nerves.isCalm;
    const feels = calm ? null : (FEELS[wish.move] ?? "worried");
    if (feels !== w.feels) {
      w.feels = feels;
      w.actor.mood = feels ?? "calm";
      w.actor.feel(w.actor.mood, 1);
    }
    if (calm && w.actor.face.feeling === "calm") w.figure.update(dt);
    else {
      const look = wish.look;
      let you = null;
      if (look) {
        const [x, z] = [look.x - root.position.x, look.z - root.position.z];
        const flat = Math.max(0.4, Math.hypot(x, z));
        const side = Math.atan2(x, z) - w.yaw;
        const eyes = wish.move === "Cower" ? 0.95 : 1.62;
        you = { side: (-Math.atan2(Math.sin(side), Math.cos(side)) * 180) / Math.PI, up: (Math.atan2(1.4 - eyes, flat) * 180) / Math.PI, distance: flat };
      }
      w.figure.update(dt, w.actor, you, far < FACE);
    }
    this.film(w, wish.move === "Film");
  }

  /** A phone between two hands. */
  private film(w: Walker, on: boolean): void {
    if (!on) return void w.phone?.setEnabled(false);
    const real = w.figure.real;
    if (!real) return;
    w.phone ??= makePhone(this.people.scene);
    const [a, b] = ["hand_r", "hand_l"].map((n) => {
      const node = real.bone(n);
      node.computeWorldMatrix(true);
      return node.getAbsolutePosition();
    });
    const isUp = Vector3.Distance(a, b) < 0.42 && a.y > w.figure.root.position.y + 1.25; // not while the arms are still coming up
    w.phone.setEnabled(isUp);
    if (!isUp) return;
    a.addToRef(b, w.phone.position).scaleInPlace(0.5);
    w.phone.position.addInPlaceFromFloats(Math.sin(w.yaw) * 0.05, 0.09, Math.cos(w.yaw) * 0.05);
    w.phone.rotation.y = w.yaw;
  }
}

function makePhone(scene: Scene): Mesh {
  const paint = (color: string, glow: number) => {
    const m = new StandardMaterial("phone", scene);
    m.diffuseColor = Color3.FromHexString(color);
    m.specularColor = Color3.Black();
    m.emissiveColor = m.diffuseColor.scale(glow);
    return m;
  };
  const back = MeshBuilder.CreateBox("phone", { width: 0.165, height: 0.08, depth: 0.011 }, scene);
  back.material = paint("#15161a", 0);
  const screen = MeshBuilder.CreateBox("phone screen", { width: 0.152, height: 0.07, depth: 0.003 }, scene);
  screen.material = paint("#7fb8e8", 0.7);
  screen.parent = back;
  screen.position.z = -0.0065;
  for (const m of [back, screen]) m.isPickable = false;
  return back;
}

/** Too far away, or behind the camera. */
function isUnseen(p: Vector3, { camera, ahead }: Street): boolean {
  const to = p.subtract(camera);
  const far = to.length();
  return far > 45 || (far > 3 && Vector3.Dot(to, ahead) < 0.25 * far);
}

/** Turns toward it, the short way, by this much at most. */
function turn(from: number, to: number, most: number): number {
  const off = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-most, Math.min(most, off));
}

/** Which way to go there without running into anything. */
function steer(at: Spot2, goal: Spot2, left: number, things: [number, number, number][]): number {
  let [x, z] = [(goal.x - at.x) / Math.max(left, 1e-3), (goal.z - at.z) / Math.max(left, 1e-3)];
  for (const [ox, oz, r] of things) {
    const [dx, dz] = [ox - at.x, oz - at.z];
    const along = dx * x + dz * z;
    const wide = r + 0.4;
    if (along < -0.2 || along > Math.min(left, 2.6) || Math.hypot(dx, dz) < 0.01) continue;
    const across = dx * z - dz * x; // which side of the way it's on
    if (Math.abs(across) >= wide) continue;
    if (Math.hypot(goal.x - ox, goal.z - oz) < r + CRATE.beside && left < 1.2) continue; // it's what they want to hide behind
    const push = (1 - Math.abs(across) / wide) * (1.25 - Math.max(0, along) / 2.8) * 1.7;
    const side = across > 0 ? -1 : 1;
    [x, z] = [x + z * side * push, z - x * side * push];
    const l = Math.hypot(x, z) || 1;
    [x, z] = [x / l, z / l];
  }
  return Math.atan2(x, z);
}

const straight = (l: (typeof LANES)[number]) => l.to - l.from;
const around = (lane: number) => 2 * straight(LANES[lane]) + 2 * Math.PI * LANES[lane].x;
/** Where that is: x, z and which way they face. */
function place(lane: number, at: number): [number, number, number] {
  const l = LANES[lane];
  const [long, bend] = [straight(l), Math.PI * l.x];
  let s = l.way > 0 ? at : around(lane) - at;
  let out: [number, number, number];
  if (s < long) out = [-l.x, l.from + s, 0];
  else if ((s -= long) < bend) out = [-Math.cos(s / l.x) * l.x, l.to + Math.sin(s / l.x) * l.x, s / l.x];
  else if ((s -= bend) < long) out = [l.x, l.to - s, Math.PI];
  else {
    s -= long;
    out = [Math.cos(s / l.x) * l.x, l.from - Math.sin(s / l.x) * l.x, Math.PI + s / l.x];
  }
  if (out[0] < 0) {
    // Around the crates near the ship
    const t = (out[1] - AROUND.z) / AROUND.long;
    const aside = AROUND.aside[lane] * Math.exp(-t * t);
    out = [out[0] + aside, out[1], out[2] - Math.atan((2 * t * aside) / AROUND.long)];
  }
  return l.way > 0 ? out : [out[0], out[1], out[2] + Math.PI];
}
