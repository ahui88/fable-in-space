// TOWNSPERSON — someone who lives here: stands around, mutters, looks at you, has an opinion of you.

import { LOOKS, type Look } from "../config/looks";
import { SHIP_BARKS } from "../config/crewData";
import type { Verdict } from "../config/officeData";
import type { HouseEnding } from "../config/casinoData";
import { PEOPLE, type Ending, type PersonId } from "../config/storyData";
import { MeshBuilder, type PhysicsAggregate, PhysicsShapeType, Vector3, type Scene } from "../core/babylon";
import { lerpAngle } from "../core/math";
import { LAYER } from "../core/physics";
import { makeStatic } from "../world/levelKit";
import { Figure, type Move } from "./crowd";
import type { PeopleModels } from "./peopleModels";

/** What they do all day. */
const HABITS: Record<PersonId, Move[]> = {
  pip: ["Phone", "Stand", "Phone"], dot: ["FoldArms", "Talk"], doc: ["Stand", "FoldArms"], gus: ["FoldArms", "Stand"],
  nessa: ["Stand", "Talk"], tilly: ["Talk", "Stand"], marl: ["Stand", "ShakeHead"], bo: ["Stand"],
  nan: ["Stand", "Talk", "FoldArms"], vesper: ["FoldArms", "Talk", "Nod"], lou: ["Stand", "Talk", "Phone"], ferris: ["Stand", "Nod"], odette: ["Talk", "Stand"], flo: ["Dance", "Talk"], moss: ["Stand", "ShakeHead"],
  wren: ["Phone", "Stand", "Nod"], barnaby: ["Talk", "Nod", "ShakeHead"], ottoline: ["Stand", "FoldArms", "Talk"], hollis: ["Stand", "FoldArms"],
};
export type Mood = Ending | HouseEnding | Verdict | "freed" | "ship" | null;
/** Farther than this nobody can tell whether they move. */
const FAR = 38;

export class Townsperson {
  readonly at = new Vector3();
  isTalking = false;
  /** After the wrong ending: can't stop dancing. */
  private isSmiling = false;
  private figure: Figure;
  private yaw = 0;
  private untilHabit = 2 + Math.random() * 6;
  private habit = 0;
  private reaction = 0;

  constructor(readonly id: PersonId, scene: Scene, people: PeopleModels, home: { at: Vector3; yaw: number }) {
    this.figure = new Figure(people, LOOKS[id], id);
    this.figure.play(HABITS[id][0]);
    this.scene = scene;
    this.moveTo(home);
  }
  private readonly scene: Scene;
  private home = 0;
  private solid: PhysicsAggregate | null = null;

  /** Lives somewhere else from now on. Null: nowhere you can see. */
  moveTo(home: { at: Vector3; yaw: number } | null): void {
    this.solid?.transformNode.dispose();
    this.solid?.dispose();
    this.solid = null;
    this.isHere = home !== null;
    this.figure.root.setEnabled(this.isHere);
    if (!home) return;
    this.at.copyFrom(home.at);
    this.home = this.yaw = home.yaw;
    this.figure.root.position.copyFrom(home.at);
    this.figure.root.rotation.y = home.yaw;
    const body = MeshBuilder.CreateCylinder(`${this.id} body`, { height: 1.8, diameter: 0.6 }, this.scene);
    body.position.set(home.at.x, 0.9, home.at.z);
    body.isVisible = false;
    body.isPickable = false;
    this.solid = makeStatic(body, this.scene, PhysicsShapeType.CYLINDER);
    this.solid.shape.filterMembershipMask = LAYER.person;
    this.solid.shape.filterCollideMask = LAYER.fighter;
  }
  private isHere = true;

  /** Above the head, for a speech bubble. */
  readonly bubbleSpot = (): Vector3 => new Vector3(this.at.x, 2.12, this.at.z);

  show(on: boolean): void {
    this.figure.root.setEnabled(on && this.isHere);
  }

  get head(): Vector3 {
    return new Vector3(this.at.x, 1.6, this.at.z);
  }

  /** A line for someone passing by. @param mood how the story on this planet ended, or "ship" for a life on board */
  bark(mood: Mood): string {
    const { after, barks } = PEOPLE[this.id];
    const lines = (mood === "ship" ? SHIP_BARKS[this.id] : mood && after[mood]) || barks;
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

/** Somebody in the background: no name, no opinions, no way out. */
export class Bystander {
  private figure: Figure;
  readonly at: Vector3;
  private untilMove = 3 + Math.random() * 8;

  constructor(people: PeopleModels, look: Look, home: { at: Vector3; yaw: number }, private readonly dances = false) {
    this.figure = new Figure(people, look, "bystander");
    this.at = home.at;
    this.figure.root.position.copyFrom(home.at);
    this.figure.root.rotation.y = home.yaw;
    this.figure.play(dances ? "Dance" : "Stand", 0.8 + Math.random() * 0.4);
  }

  show(on: boolean): void {
    this.figure.root.setEnabled(on);
  }

  update(dt: number, hero: Vector3): void {
    if (Math.hypot(hero.x - this.at.x, hero.z - this.at.z) > 26) return;
    this.untilMove -= dt;
    if (this.untilMove <= 0 && !this.dances) {
      this.untilMove = 5 + Math.random() * 9;
      this.figure.play((["Stand", "FoldArms", "Stand", "ShakeHead", "Phone"] as const)[Math.floor(Math.random() * 5)]);
    }
    this.figure.update(dt);
  }
}
