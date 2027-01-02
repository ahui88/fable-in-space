// CROWD — a person who stands in the world and plays recorded moves: townspeople.
// (The hero has his own, far more careful animator, because a fight needs exact timing.)

import type { Look } from "../config/looks";
import { Quaternion, Vector3, type TransformNode } from "../core/babylon";
import { smoothstep } from "../core/math";
import type { Clip } from "./clips";
import type { PeopleModels, Person } from "./peopleModels";
import type { Watched } from "./gaze";
import type { Performer } from "./performer";
import { bodyOf, isReal } from "../real/cast";
import { RealBody } from "../real/body";
import { PoseLayer } from "./pose";
import { Wander } from "./random";

export type Move = "Stand" | "Talk" | "FoldArms" | "Dance" | "Nod" | "ShakeHead" | "Punch" | "Zombie" | "Phone" | "Fix" | "Hurt" | "Walk" | "Sit" | Fright;
/** What only the lifelike bodies can do: hide, run, watch a fight. */
export type Fright = "Run" | "Cower" | "Cheer" | "Clap" | "Film" | "Nervous" | "Peek" | "HandsUp";
const STAND_IN: Partial<Record<Move, Move>> = { Run: "Walk", Cower: "Stand", Cheer: "Stand", Clap: "Stand", Film: "Stand", Nervous: "Stand", Peek: "Stand", HandsUp: "Stand" };

/** Seconds to blend from one move into the next. */
const BLEND = 0.55;
/** The hips lead, hands and fingers arrive last. Seconds. */
const LATE: [RegExp, number][] = [[/^(pelvis|spine|thigh|calf|foot|ball)/, 0], [/^(neck|clavicle)/, 0.04], [/^(Head|upperarm)/, 0.07], [/^lowerarm/, 0.12], [/./, 0.17]];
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
  private blend = 9;
  private stoop: number;
  private late: number[];
  /** Nobody repeats a gesture at exactly the same speed. */
  private hurry = new Wander(Math.random, 2.2);
  private layer: PoseLayer;
  /** Above 0: how lively the recorded move is, 1 as recorded. */
  liveliness = 1;

  real: RealBody | null = null;

  constructor(private readonly people: PeopleModels, look: Look, name: string) {
    this.person = people.create(look, name);
    const body = bodyOf(name);
    if (isReal(body)) this.real = new RealBody(this.person, body, people.scene, people.shadows);
    this.turns = this.person.bones.map((b) => b.rotationQuaternion?.clone() ?? new Quaternion());
    this.layer = new PoseLayer(this.person.bones.map((b, i) => ({ name: b.name, turn: this.turns[i].clone() })));
    this.late = this.person.bones.map((b) => (LATE.find(([name]) => name.test(b.name)) as [RegExp, number])[1]);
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
    this.time = move === "Stand" || move === "Talk" || move === "FoldArms" ? Math.random() * this.clip(move).length : 0; // loops can begin anywhere
    this.blend = 0;
  }
  private speed = 1;

  length(move: Move): number {
    return this.clip(move).length;
  }

  /**
   * @param actor adds eyes, breath, posture and a face
   * @param you who they look at, from this body
   */
  update(dt: number, actor: Performer | null = null, you: Watched | null = null, showsFace = false): void {
    const clip = this.clip(this.move);
    this.time = (this.time + dt * this.speed * (1 + 0.14 * this.hurry.step(dt)) * (0.8 + 0.2 * this.liveliness)) % clip.length;
    this.blend = Math.min(BLEND + 0.2, this.blend + dt);
    this.person.bones.forEach((b, i) => {
      const turn = this.turns[i];
      const t = smoothstep((this.blend - this.late[i]) / BLEND);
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
      const shown = (b.rotationQuaternion ??= new Quaternion());
      shown.copyFrom(turn);
      if (b.name === "Head") shown.multiplyInPlace(CHIN_UP);
      if (this.stoop && /^spine_0[23]$/.test(b.name)) shown.multiplyInPlace(Quaternion.RotationAxis(X, this.stoop / 2));
      if (this.stoop && b.name === "neck_01") shown.multiplyInPlace(Quaternion.RotationAxis(X, -this.stoop * 0.7));
    });
    if (!actor) return void this.real?.update(dt, { move: this.move, isSeen: false }, null);
    actor.update(dt, you, this.layer.faces);
    this.layer.bend(this.person.bones.map((b) => b.rotationQuaternion as Quaternion), actor.posture);
    if (showsFace && !this.real?.isReady) this.person.face().pose(actor.face.now, actor.eyes);
    this.real?.update(dt, { move: this.move, isSeen: showsFace }, actor);
  }

  /** Hold still at this moment of the move, like a picture of it. */
  pose(seconds: number): void {
    this.blend = 9;
    this.time = seconds % this.clip(this.move).length;
    this.update(0);
  }

  private clip(move: Move): Clip {
    const c = this.people.clips.get(STAND_IN[move] ?? move);
    if (!c) throw new Error(`There is no animation called "${move}"`);
    return c;
  }
}
