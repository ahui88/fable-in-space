// TOWNSPERSON — someone who lives here: stands around, mutters, looks at you, has an opinion of you.

import { LOOKS } from "../config/looks";
import { PEOPLE, type Ending, type PersonId } from "../config/storyData";
import { MeshBuilder, PhysicsShapeType, Vector3, type Scene } from "../core/babylon";
import { lerpAngle } from "../core/math";
import { LAYER } from "../core/physics";
import { makeStatic } from "../world/levelKit";
import { Figure, type Move } from "./crowd";
import type { PeopleModels } from "./peopleModels";

/** What they do all day. */
const HABITS: Record<PersonId, Move[]> = {
  pip: ["Phone", "Stand", "Phone"], dot: ["FoldArms", "Talk"], doc: ["Stand", "FoldArms"], gus: ["FoldArms", "Stand"],
  nessa: ["Stand", "Talk"], tilly: ["Talk", "Stand"], marl: ["Stand", "ShakeHead"], bo: ["Stand"],
};
/** Farther than this nobody can tell whether they move. */
const FAR = 38;

export class Townsperson {
  readonly at: Vector3;
  isTalking = false;
  /** After the wrong ending: can't stop dancing. */
  private isSmiling = false;
  private figure: Figure;
  private yaw: number;
  private untilHabit = 2 + Math.random() * 6;
  private habit = 0;
  private reaction = 0;

  constructor(readonly id: PersonId, scene: Scene, people: PeopleModels, home: { at: Vector3; yaw: number }) {
    this.figure = new Figure(people, LOOKS[id], id);
    this.at = home.at.clone();
    this.home = home.yaw;
    this.yaw = home.yaw;
    this.figure.root.position.copyFrom(home.at);
    this.figure.root.rotation.y = home.yaw;
    this.figure.play(HABITS[id][0]);
    const body = MeshBuilder.CreateCylinder(`${id} body`, { height: 1.8, diameter: 0.6 }, scene);
    body.position.set(home.at.x, 0.9, home.at.z);
    body.isVisible = false;
    body.isPickable = false;
    const solid = makeStatic(body, scene, PhysicsShapeType.CYLINDER);
    solid.shape.filterMembershipMask = LAYER.person;
    solid.shape.filterCollideMask = LAYER.fighter;
  }
  private readonly home: number;

  /** Above the head, for a speech bubble. */
  readonly bubbleSpot = (): Vector3 => new Vector3(this.at.x, 2.12, this.at.z);

  show(on: boolean): void {
    this.figure.root.setEnabled(on);
  }

  get head(): Vector3 {
    return new Vector3(this.at.x, 1.6, this.at.z);
  }

  /** A line for someone passing by. */
  bark(ending: Ending | null): string {
    const lines = ending ? PEOPLE[this.id].after[ending] : PEOPLE[this.id].barks;
    return lines[Math.floor(Math.random() * lines.length)];
  }

  smile(on: boolean): void {
    this.isSmiling = on;
    if (on) this.figure.play("Dance", 0.9 + Math.random() * 0.2);
  }

  react(move: Move): void {
    this.figure.play(move);
    this.reaction = Math.min(3, Math.max(0.9, this.figure.length(move)));
  }

  update(dt: number, hero: Vector3): void {
    const distance = Math.hypot(hero.x - this.at.x, hero.z - this.at.z);
    this.figure.root.setEnabled(distance < 70);
    if (distance > FAR) return;
    const looks = (this.isTalking || distance < 3.2) && !(this.isSmiling && !this.isTalking);
    const goal = looks ? Math.atan2(hero.x - this.at.x, hero.z - this.at.z) : this.home;
    this.yaw = lerpAngle(this.yaw, goal, 1 - Math.exp(-(this.isTalking ? 6 : 3) * dt));
    this.figure.root.rotation.y = this.yaw;
    this.pickMove(dt);
    this.figure.update(dt);
  }

  private pickMove(dt: number): void {
    if (this.reaction > 0) {
      this.reaction -= dt;
      if (this.reaction > 0) return;
      this.untilHabit = 0;
    }
    if (this.isTalking) return this.figure.play("Talk");
    if (this.isSmiling) return this.figure.play("Dance");
    this.untilHabit -= dt;
    if (this.untilHabit > 0) return;
    this.untilHabit = 5 + Math.random() * 8;
    this.habit = (this.habit + 1) % HABITS[this.id].length;
    this.figure.play(HABITS[this.id][this.habit]);
  }
}
