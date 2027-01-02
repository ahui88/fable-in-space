// TOWNSPERSON — someone who lives here: stands around, mutters, looks at you, has an opinion of you.

import { LOOKS, type Look } from "../config/looks";
import { SHIP_BARKS } from "../config/crewData";
import type { Verdict } from "../config/officeData";
import type { HouseEnding } from "../config/casinoData";
import { PEOPLE, type Ending, type PersonId } from "../config/storyData";
import { type AbstractMesh, MeshBuilder, type PhysicsAggregate, PhysicsShapeType, Vector3, type Scene } from "../core/babylon";
import { LAYER } from "../core/physics";
import { makeStatic } from "../world/levelKit";
import { Figure, type Move } from "./crowd";
import { feelingsOf, guess } from "../config/feelingData";
import type { ArtEnding } from "../config/paintData";
import { TEMPERS, type Feeling } from "../config/faceData";
import type { Watched } from "./gaze";
import type { PeopleModels } from "./peopleModels";
import { Performer } from "./performer";
import { Spring } from "./random";

/** What they do all day. */
const HABITS: Record<PersonId, Move[]> = {
  pip: ["Phone", "Stand", "Phone"], dot: ["FoldArms", "Talk"], doc: ["Stand", "FoldArms"], gus: ["FoldArms", "Stand"],
  nessa: ["Stand", "Talk"], tilly: ["Talk", "Stand"], marl: ["Stand", "ShakeHead"], bo: ["Stand"],
  nan: ["Stand", "Talk", "FoldArms"], vesper: ["FoldArms", "Talk", "Nod"], lou: ["Stand", "Talk", "Phone"], ferris: ["Stand", "Nod"], odette: ["Talk", "Stand"], flo: ["Dance", "Talk"], moss: ["Stand", "ShakeHead"],
  wren: ["Phone", "Stand", "Nod"], barnaby: ["Talk", "Nod", "ShakeHead"], ottoline: ["Stand", "FoldArms", "Talk"], hollis: ["Stand", "FoldArms"],
  ida: ["FoldArms", "Stand", "Talk"], bertram: ["FoldArms"],
};
export type Mood = Ending | HouseEnding | Verdict | ArtEnding | "freed" | "ship" | null;
/** Farther than this nobody can tell whether they move. */
const FAR = 38;
/** Farther than this a face is a few pixels. */
const FACE = 11;
/** They only turn their feet when you're this far to the side, and then all the way. Radians. */
const TURN = 0.6;
/** What a gesture does to a face. */
export const REACTIONS: Partial<Record<Move, Feeling>> = { Hurt: "shocked", Dance: "laugh", Nod: "warm", ShakeHead: "annoyed" };

export class Townsperson {
  readonly at = new Vector3();
  readonly actor: Performer;
  private talks = false;
  private turning = new Spring();
  private heading = 0;
  private gesture = 0;
  /** Farther away, every other frame is enough for a face. */
  private odd = false;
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
    this.actor = new Performer(id);
    if (id === "ida") this.figure.person.restyle(this.figure.person.look, { power: 0, veins: 0, wrinkles: 1, glow: "#000000" }); // forty years outdoors
    this.scene = scene;
    this.moveTo(home);
  }

  /** In a conversation with you. */
  get isTalking(): boolean {
    return this.talks;
  }
  set isTalking(on: boolean) {
    if (!on && this.talks) this.actor.hush();
    this.talks = on;
    this.actor.isListening = on;
    this.gesture = 0;
  }

  /**
   * Says a line.
   * @param key its name in config/storyData.ts, or null for something said in passing
   * @param after seconds to take in what you just said
   * @param feeling when it's clear from what just happened, not from the words
   */
  speak(key: string | null, words: string, after = 0, feeling: Feeling | null = null): void {
    this.actor.say(words, this.isSmiling ? ["forced"] : feeling ? [feeling] : key ? feelingsOf(key, words) : guess(words), after);
    this.gesture = 0;
  }

  private readonly scene: Scene;
  private home = 0;
  private solid: PhysicsAggregate | null = null;

  /** Lives somewhere else from now on. Null: nowhere you can see. */
  moveTo(home: { at: Vector3; yaw: number; sits?: boolean } | null): void {
    this.solid?.transformNode.dispose();
    this.solid?.dispose();
    this.solid = null;
    this.isHere = home !== null;
    this.figure.root.setEnabled(this.isHere);
    if (!home) return;
    this.at.copyFrom(home.at);
    this.sits = home.sits ?? false;
    if (this.sits) this.figure.play("Sit");
    this.home = this.yaw = this.heading = home.yaw;
    this.turning = new Spring();
    this.figure.root.position.copyFrom(home.at);
    this.figure.root.rotation.y = home.yaw;
    const body = MeshBuilder.CreateCylinder(`${this.id} body`, { height: 1.8, diameter: 0.6 }, this.scene);
    body.position.set(home.at.x, home.at.y + 0.9, home.at.z);
    body.isVisible = false;
    body.isPickable = false;
    this.solid = makeStatic(body, this.scene, PhysicsShapeType.CYLINDER);
    this.solid.shape.filterMembershipMask = LAYER.person;
    this.solid.shape.filterCollideMask = LAYER.fighter;
  }
  private isHere = true;
  /** On a chair: he only turns his head. */
  sits = false;

  /** Above the head, for a speech bubble. */
  readonly bubbleSpot = (): Vector3 => new Vector3(this.at.x, this.at.y + (this.sits ? 1.7 : 2.12), this.at.z);

  show(on: boolean): void {
    this.figure.root.setEnabled(on && this.isHere);
  }

  /** Which way they face, in radians. */
  get facing(): number {
    return this.yaw;
  }

  get meshes(): readonly AbstractMesh[] {
    return this.figure.person.meshes;
  }

  /** Every mesh of him, the lifelike body's too. */
  get everything(): AbstractMesh[] {
    return this.figure.root.getChildMeshes();
  }

  get isAround(): boolean {
    return this.isHere;
  }

  get head(): Vector3 {
    return new Vector3(this.at.x, this.at.y + (this.sits ? 1.15 : 1.6), this.at.z);
  }

  /** A line for someone passing by. @param mood how the story on this planet ended, or "ship" for a life on board */
  bark(mood: Mood): string {
    const { after, barks } = PEOPLE[this.id];
    const lines = (mood === "ship" ? SHIP_BARKS[this.id] : mood && after[mood]) || barks;
    return lines[Math.floor(Math.random() * lines.length)];
  }

  smile(on: boolean): void {
    this.isSmiling = on;
    this.actor.mood = on ? "forced" : (TEMPERS[this.id]?.mood ?? "calm");
    if (on) this.actor.feel("forced", 1);
    if (on) this.figure.play("Dance", 0.9 + Math.random() * 0.2);
  }

  react(move: Move): void {
    if (!this.sits) this.figure.play(move);
    this.actor.feel(this.isSmiling ? "forced" : (REACTIONS[move] ?? "calm"));
    this.reaction = Math.min(3, Math.max(0.9, this.figure.length(move)));
  }

  /**
   * @param hero his feet
   * @param eyes his eyes: what you look at when you talk to someone
   * @param camera nobody sees a face from across the street
   */
  update(dt: number, hero: Vector3, eyes: Vector3 = hero.add(EYES_UP), camera: Vector3 = hero): void {
    // Somebody on another floor is far away.
    const distance = Math.hypot(hero.x - this.at.x, hero.z - this.at.z) + (Math.abs(hero.y - this.at.y) > 1.7 ? 6 : 0);
    this.figure.root.setEnabled(distance < 70);
    if (distance > FAR) return;
    const looks = (this.isTalking || distance < 4.2) && !(this.isSmiling && !this.isTalking);
    const danger = this.alarm && this.canBeAlarmed ? this.alarm.look : null;
    if (danger) this.turnTo(dt, Math.atan2(danger.x - this.at.x, danger.z - this.at.z), true);
    else this.turnTo(dt, looks ? Math.atan2(hero.x - this.at.x, hero.z - this.at.z) : this.home, looks);
    this.pickMove(dt);
    const near = Vector3.DistanceSquared(camera, this.at) < FACE * FACE;
    this.figure.update(dt, this.actor, looks ? this.see(eyes, distance) : null, near && this.isHere && (this.isTalking || distance < 5 || (this.odd = !this.odd)));
  }

  /** Eyes first, then the head, and the feet only when they must. */
  private turnTo(dt: number, goal: number, looks: boolean): void {
    const off = Math.atan2(Math.sin(goal - this.heading), Math.cos(goal - this.heading));
    if (!this.sits && Math.abs(off) > (looks ? (this.isTalking ? 0.3 : TURN) : 0.05)) this.heading += off;
    this.yaw = this.turning.step(this.heading - this.home, 0.95, dt) + this.home;
    this.figure.root.rotation.y = this.yaw;
  }

  /** Where that is, from this body: degrees to the left and up. */
  private see(eyes: Vector3, distance: number): Watched {
    const [x, z] = [eyes.x - this.at.x, eyes.z - this.at.z];
    const side = Math.atan2(x, z) - this.yaw;
    const flat = Math.max(0.3, distance);
    return { side: (-Math.atan2(Math.sin(side), Math.cos(side)) * 180) / Math.PI, up: (Math.atan2(eyes.y - this.eyeHeight, flat) * 180) / Math.PI, distance: flat };
  }
  private get eyeHeight(): number {
    return this.figure.root.position.y + this.faceHeight;
  }
  /** Meters from their feet to their eyes. */
  get faceHeight(): number {
    return (LOOKS[this.id].body === "woman" ? 1.65 : 1.7) * this.figure.root.scaling.y - (this.sits ? 0.45 : 0);
  }

  /** A fight, or a feared hero: what they do about it, and where they look (real/folkNerves.ts). Null: the usual. */
  alarm: { move: Move; look: { x: number; z: number }; feeling: Feeling } | null = null;
  /** Would do something about it. Not while talking, sitting, or dancing for the Company. */
  get canBeAlarmed(): boolean {
    return this.isHere && !this.sits && !this.isTalking && !this.isSmiling && this.reaction <= 0 && this.figure.real?.isReady === true;
  }

  private pickMove(dt: number): void {
    if (this.sits) return; // he's comfortable
    if (this.alarm && this.canBeAlarmed) {
      this.untilHabit = 0;
      if (this.actor.mood !== this.alarm.feeling) this.actor.feel(this.alarm.feeling, 1, 0.5);
      return this.figure.play(this.alarm.move);
    }
    if (this.reaction > 0) {
      this.reaction -= dt;
      if (this.reaction > 0) return;
      this.untilHabit = 0;
      this.gesture = 0;
    }
    if (this.isTalking) return this.gesticulate(dt);
    if (this.isSmiling) return this.figure.play("Dance");
    this.untilHabit -= dt;
    if (this.untilHabit > 0) return;
    this.untilHabit = 5 + Math.random() * 8;
    this.habit = (this.habit + 1) % HABITS[this.id].length;
    this.figure.play(HABITS[this.id][this.habit]);
  }

  /** Hands talk while the mouth does. A listener stands still, or folds his arms if that's how he feels. */
  private gesticulate(dt: number): void {
    const { actor, figure } = this;
    figure.liveliness = actor.isSpeaking ? actor.energy : 0.8;
    this.gesture -= dt;
    if (this.gesture > 0) return;
    const { feeling } = actor.face;
    if (!actor.isSpeaking) {
      const closed = feeling === "annoyed" || feeling === "angry" || feeling === "smug" || HABITS[this.id].includes("FoldArms");
      figure.play(closed && Math.random() < 0.5 ? "FoldArms" : "Stand");
      this.gesture = 6 + Math.random() * 6;
      return;
    }
    if (HABITS[this.id].length === 1 && this.id === "bertram") return figure.play("FoldArms"); // he was told to hold it
    const quiet = actor.energy < 0.75;
    figure.play(Math.random() < (quiet ? 0.45 : 0.9) ? "Talk" : "Stand");
    this.gesture = 2 + Math.random() * 3.5;
  }
}
const EYES_UP = new Vector3(0, 1.66, 0);

/** Somebody in the background: no name, no opinions, no way out. */
export class Bystander {
  readonly figure: Figure;
  readonly at: Vector3;
  private untilMove = 3 + Math.random() * 8;

  constructor(people: PeopleModels, id: string, look: Look, home: { at: Vector3; yaw: number }, private readonly dances = false) {
    this.figure = new Figure(people, look, id);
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
