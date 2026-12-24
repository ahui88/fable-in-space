// CROWD — a person who stands in the world and plays recorded moves: townspeople.
// (The hero has his own, far more careful animator, because a fight needs exact timing.)

import type { Look } from "../config/looks";
import { Quaternion, Vector3, type TransformNode } from "../core/babylon";
import { smoothstep } from "../core/math";
import type { Clip } from "./clips";
import type { PeopleModels, Person } from "./peopleModels";

export type Move = "Stand" | "Talk" | "FoldArms" | "Dance" | "Nod" | "ShakeHead" | "Punch" | "Zombie" | "Phone" | "Fix" | "Hurt" | "Walk";

/** Seconds to blend from one move into the next. */
const BLEND = 0.35;
const X = new Vector3(1, 0, 0);
/** The recorded moves look a little at the floor. */
const CHIN_UP = Quaternion.RotationAxis(X, -0.16);

export class Figure {
  readonly person: Person;
  private buffer = new Float32Array(4);
  private turns: Quaternion[];
  private from: { turn: Quaternion; place: Vector3 }[];
  private move: Move = "Stand";
  private time = Math.random() * 3;
  private blend = 1;
  private stoop: number;

  constructor(private readonly people: PeopleModels, look: Look, name: string) {
    this.person = people.create(look, name);
    this.turns = this.person.bones.map((b) => b.rotationQuaternion?.clone() ?? new Quaternion());
    this.from = this.person.bones.map((b) => ({ turn: new Quaternion(), place: b.position.clone() }));
    this.stoop = look.age > 0.5 ? (look.age - 0.4) * 0.6 : 0;
    this.update(0);
  }

  get root(): TransformNode {
    return this.person.root;
  }

  play(move: Move, speed = 1): void {
    this.speed = speed;
    if (move === this.move) return;
    this.person.bones.forEach((b, i) => {
      this.from[i].turn.copyFrom(this.turns[i]);
      this.from[i].place.copyFrom(b.position);
    });
    this.move = move;
    this.time = 0;
    this.blend = 0;
  }
  private speed = 1;

  length(move: Move): number {
    return this.clip(move).length;
  }

  update(dt: number): void {
    const clip = this.clip(this.move);
    this.time = (this.time + dt * this.speed) % clip.length;
    this.blend = Math.min(1, this.blend + dt / BLEND);
    const t = smoothstep(this.blend);
    this.person.bones.forEach((b, i) => {
      const turn = this.turns[i];
      const track = clip.turns.get(b.name);
      if (track) {
        const [x, y, z, w] = track.read(this.time, this.buffer);
        turn.copyFromFloats(x, y, z, w);
      }
      const place = clip.places.get(b.name)?.read(this.time, this.buffer);
      if (place) b.position.set(place[0], place[1] * (this.person.look.body === "woman" && b.name === "pelvis" ? 0.982 : 1), place[2]);
      if (t < 1) {
        Quaternion.SlerpToRef(this.from[i].turn, turn, t, turn);
        if (place) Vector3.LerpToRef(this.from[i].place, b.position, t, b.position);
      }
      b.rotationQuaternion = b.rotationQuaternion ?? new Quaternion();
      b.rotationQuaternion.copyFrom(turn);
      if (b.name === "Head") b.rotationQuaternion.multiplyInPlace(CHIN_UP);
      if (this.stoop && /^spine_0[23]$/.test(b.name)) b.rotationQuaternion.multiplyInPlace(Quaternion.RotationAxis(X, this.stoop / 2));
      if (this.stoop && b.name === "neck_01") b.rotationQuaternion.multiplyInPlace(Quaternion.RotationAxis(X, -this.stoop * 0.7));
    });
  }

  private clip(move: Move): Clip {
    const c = this.people.clips.get(move);
    if (!c) throw new Error(`There is no animation called "${move}"`);
    return c;
  }
}
