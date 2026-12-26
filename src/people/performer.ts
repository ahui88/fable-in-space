// ─────────────────────────────────────────────────────────────────────────────
// PERFORMER — the actor. Puts feelings, words, eyes, breath and posture together.
//
// The order things happen in is what makes someone look alive: first the eyes, then the
// face, then the words, then the head and hands. So a feeling starts a moment before the
// sentence it belongs to, a nod lands on the word that matters, and a listener reacts
// before you've finished.
//
// The output is a handful of angles and muscles. faceRig.ts and pose.ts put them on a body.
// No Babylon in here.
// ─────────────────────────────────────────────────────────────────────────────

import { EYES, FEELINGS, TEMPERS, type Feeling, type Pull, type Temper } from "../config/faceData";
import { Blinks, Expression } from "./expression";
import { Gaze, type Angles, type Attention, type Watched } from "./gaze";
import { between, seeded, Spring, Wander, type Chance } from "./random";
import { mouthAt, planSpeech, type Plan } from "./speech";

/** What the performance adds to the recorded animation. Degrees. Side and tilt go to the person's own left. */
export interface Posture {
  headSide: number;
  headNod: number;
  headTilt: number;
  chestSide: number;
  chestLean: number;
  chestTilt: number;
  /** Up. */
  shoulderL: number;
  shoulderR: number;
}

/** The feeling comes this many seconds before its words. */
const AHEAD = 0.16;
/** The recorded moves were made with the head down. Degrees. */
const CHIN = -4;

export class Performer {
  readonly face: Expression;
  readonly gaze: Gaze;
  readonly posture: Posture = { headSide: 0, headNod: 0, headTilt: 0, chestSide: 0, chestLean: 0, chestTilt: 0, shoulderL: 0, shoulderR: 0 };
  /** Where each eye points in its socket. */
  eyes: Angles = { side: 0, up: 0 };
  /** Called for every spoken syllable. */
  onSyllable: ((tune: number) => void) | null = null;
  /** In a conversation: the other one may be talking. */
  isListening = false;
  /** What they feel when nothing in particular is going on. */
  mood: Feeling;

  private readonly blinks: Blinks;
  private readonly chance: Chance;
  private readonly temper: Temper;
  private plan: Plan | null = null;
  private feelings: Feeling[] = [];
  private time = 0;
  private hasBegun = false;
  private sentence = 0;
  private syllable = 0;
  private pause = 0;
  private beat = 0;
  private nods: { age: number; length: number; nod: number; tilt: number; side: number }[] = [];
  private untilNod = 3;
  private linger = 0;
  private laughing = 0;

  private breath = 0;
  private wanders: Record<"nod" | "tilt" | "side" | "lean" | "sway" | "breath", Wander>;
  private tilt = new Spring();
  private nod = new Spring();
  private lean = new Spring();
  private turn = new Spring();
  private shrug = new Spring();
  private weight = new Spring();
  private weightGoal = 0;
  private untilShift = 4;
  private tiltTo = 1;

  constructor(name: string, chance?: Chance) {
    // Their habits belong to them. What they do next is new every time.
    const own = seeded(name);
    this.chance = chance ?? Math.random;
    this.temper = TEMPERS[name] ?? { shows: between(own, 0.8, 1.05), blinks: between(own, 0.85, 1.25), moves: between(own, 0.8, 1.05) };
    this.mood = this.temper.mood ?? "calm";
    this.face = new Expression(own, this.temper);
    this.gaze = new Gaze(this.chance);
    this.blinks = new Blinks(this.chance, this.temper.blinks ?? 1);
    const w = (pace: number) => new Wander(this.chance, pace);
    this.wanders = { nod: w(1.9), tilt: w(2.6), side: w(2.3), lean: w(4.1), sway: w(3.3), breath: w(5) };
    this.breath = this.chance() * 6;
    this.face.feel(this.mood, 0.55);
  }

  get isSpeaking(): boolean {
    return this.plan !== null;
  }

  get energy(): number {
    return (FEELINGS[this.face.feeling].energy ?? 1) * (this.temper.moves ?? 1);
  }

  /**
   * @param feelings one or more, spread over the sentences
   * @param after seconds to take something in first
   */
  say(text: string, feelings: Feeling[], after = 0): void {
    this.plan = planSpeech(text, this.chance, this.temper.talks ?? 1);
    this.feelings = feelings.length ? feelings : [this.mood];
    this.time = -after;
    this.hasBegun = false;
    this.sentence = this.syllable = this.pause = this.beat = 0;
    // Back to you before the first word, or away for a moment, if it needs thinking about.
    this.gaze.turnAway(this.feelings[0] === "thinking", "talking", this.contact);
  }

  /** Stop talking, now. The mouth closes by itself. */
  hush(): void {
    this.plan = null;
  }

  /** @param seconds until the usual mood comes back */
  feel(feeling: Feeling, strength = 1, seconds = between(this.chance, 3.5, 6)): void {
    if (feeling === "laugh" && this.face.feeling !== "laugh") this.laughing = between(this.chance, 0.9, 1.5);
    this.face.feel(feeling, strength);
    this.linger = seconds;
    if (this.chance() < 0.7) this.tiltTo = this.chance() < 0.5 ? -1 : 1;
    // Big feelings begin with a blink more often than not.
    if (feeling !== "forced" && this.chance() < 0.45) this.blinks.now();
  }

  private get contact(): number {
    return FEELINGS[this.face.feeling].contact ?? 1;
  }

  /**
   * @param you the face to look at, seen from this body
   * @param faces which way the face points right now, with the animation in it
   */
  update(dt: number, you: Watched | null, faces: Angles): void {
    const look = FEELINGS[this.face.feeling];
    const mouth = this.talk(dt);
    if (!this.plan) this.settle(dt);
    const attention: Attention = this.face.feeling === "thinking" ? "thinking" : this.plan ? "talking" : this.isListening ? "listening" : "alone";
    this.gaze.update(dt, you, attention, this.contact);
    if (this.gaze.jumped && this.chance() < EYES.withLook && this.face.feeling !== "forced") this.blinks.now();
    this.eyes = this.gaze.inSocket(dt, faces);

    const [l, r] = this.blinks.update(dt, look.blinks ?? 1);
    // The upper lid rests on the eye: it goes down with it, and up a little.
    const follow = Math.max(-0.1, -this.eyes.up * EYES.lidPerDegree);
    this.face.update(dt, mouth, [Math.max(l, follow + l * (1 - follow)), Math.max(r, follow + r * (1 - follow))]);
    this.move(dt);
  }

  private talk(dt: number): Pull | null {
    const { plan, chance } = this;
    if (!plan) return null;
    this.time += dt;
    const { time } = this;
    if (!this.hasBegun && time >= -AHEAD) {
      this.hasBegun = true;
      this.feel(this.feelings[0]);
    }
    while (this.sentence < plan.sentences.length - 1 && time > plan.sentences[this.sentence + 1] - AHEAD) {
      this.sentence++;
      const at = Math.min(this.feelings.length - 1, Math.floor((this.sentence * this.feelings.length) / plan.sentences.length));
      const before = Math.min(this.feelings.length - 1, Math.floor(((this.sentence - 1) * this.feelings.length) / plan.sentences.length));
      // The same feeling goes on, in a slightly different way.
      if (at !== before) this.feel(this.feelings[at]);
      else if (chance() < 0.55) this.feel(this.feelings[at], between(chance, 0.75, 1));
    }
    while (this.syllable < plan.syllables.length && time >= plan.syllables[this.syllable].at) {
      const { tune } = plan.syllables[this.syllable++];
      this.onSyllable?.(tune);
    }
    while (this.pause < plan.pauses.length && time >= plan.pauses[this.pause].at) {
      const long = plan.pauses[this.pause++].length > 0.3;
      if (long && this.face.feeling !== "forced" && chance() < EYES.inPause) this.blinks.now();
      if (long && chance() < 0.35) this.gaze.turnAway(!this.gaze.isAway, "talking", this.contact);
    }
    while (this.beat < plan.beats.length && time >= plan.beats[this.beat].at - 0.05) {
      const { strength, asks } = plan.beats[this.beat++];
      const s = strength * this.energy;
      const kind = chance();
      const way = chance() < 0.5 ? -1 : 1;
      const tilt = asks || kind > 0.8 ? way * 3.2 * s : way * between(chance, 0, 0.8);
      const side = kind > 0.62 && kind <= 0.8 ? way * 3.4 * s : 0;
      this.nods.push({ age: 0, length: between(chance, 0.38, 0.62), nod: (kind <= 0.62 ? 3.6 : 1.1) * s * (asks ? -0.6 : 1), tilt, side });
      if (asks || chance() < 0.5) {
        const up = between(chance, 0.2, 0.42) * Math.min(1.3, s);
        this.face.flick(this.face.feeling === "angry" || this.face.feeling === "annoyed" ? { browDownL: up, browDownR: up * 0.8 } : { browUpL: up, browUpR: up * between(chance, 0.6, 1) }, between(chance, 0.35, 0.6));
      }
    }
    if (time > plan.length + 0.1) {
      this.plan = null;
      this.gaze.turnAway(false, "listening", this.contact);
    }
    return mouthAt(plan, time);
  }

  /** Nothing to say: the last feeling fades, a listener nods along. */
  private settle(dt: number): void {
    this.linger -= dt;
    if (this.linger <= 0) {
      this.linger = between(this.chance, 5, 11);
      this.face.feel(this.mood, between(this.chance, 0.35, 0.7) * (this.mood === "forced" ? 1.6 : 1));
    }
    if (!this.isListening) return;
    this.untilNod -= dt;
    if (this.untilNod > 0) return;
    this.untilNod = between(this.chance, 3.5, 9);
    const m = this.temper.moves ?? 1;
    this.nods.push({ age: 0, length: between(this.chance, 0.55, 0.9), nod: between(this.chance, 1.6, 3.4) * m, tilt: between(this.chance, -1.5, 1.5), side: 0 });
  }

  private move(dt: number): void {
    const look = FEELINGS[this.face.feeling];
    const w = Object.fromEntries(Object.entries(this.wanders).map(([k, x]) => [k, x.step(dt)])) as Record<keyof typeof this.wanders, number>;
    const p = this.posture;
    const stiff = this.face.feeling === "forced" ? 0.3 : 1;

    // Weight from one leg to the other, now and then.
    this.untilShift -= dt;
    if (this.untilShift <= 0) {
      this.untilShift = between(this.chance, 5, 14);
      this.weightGoal = between(this.chance, -1, 1);
    }
    const weight = this.weight.step(this.weightGoal, 1.6, dt);

    // Breath: in is quicker than out, and no two are the same depth.
    this.breath += dt * 1.55 * (look.breath ?? 1) * (this.plan ? 1.25 : 1) * (1 + 0.18 * w.breath);
    const chest = (0.5 - 0.5 * Math.cos(this.breath + 0.45 * Math.sin(this.breath))) * (0.8 + 0.3 * w.breath);

    let [nod, tilt, side] = [0, 0, 0];
    for (const n of this.nods) {
      n.age += dt;
      const x = Math.min(1, n.age / n.length);
      // Down fast, back slowly, and a little past the middle.
      const wave = Math.sin(Math.PI * x ** 0.72) * (1 - 0.25 * x) - 0.12 * Math.sin(2 * Math.PI * x) * x;
      nod += n.nod * wave;
      tilt += n.tilt * wave;
      side += n.side * wave;
    }
    this.nods = this.nods.filter((n) => n.age < n.length);

    this.laughing = Math.max(0, this.laughing - dt);
    const shake = this.laughing > 0 ? Math.sin(this.breath * 17) * Math.min(1, this.laughing * 1.6) : 0;

    const turn = this.turn.step(this.gaze.head.side * 0.24, 1.1, dt);
    const lean = this.lean.step((look.lean ?? 0) + (this.isListening && !this.plan ? 0.8 : 0), 0.9, dt);
    const shrug = this.shrug.step((look.shrug ?? 0) * 5, 0.5, dt);
    p.chestSide = turn + stiff * w.sway * 1.3;
    p.chestLean = lean + stiff * w.lean * 0.7 - chest * 0.9 + shake * 0.5;
    p.chestTilt = stiff * (weight * 1.5 + w.sway * 0.5);
    p.headSide = this.gaze.head.side - turn + side + stiff * w.side * 1.1;
    p.headNod = CHIN + this.nod.step(look.nod ?? 0, 0.6, dt) - this.gaze.head.up - lean * 0.6 + chest * 0.7 + nod + stiff * w.nod * 0.8 + shake * 0.7;
    // Heads stay level when the body leans, more or less.
    p.headTilt = this.tilt.step((look.tilt ?? 0) * this.tiltTo, 0.8, dt) + tilt - p.chestTilt * 0.55 + stiff * w.tilt * 1.1;
    p.shoulderL = shrug + chest * 1.5 + Math.max(0, -weight) * 0.8;
    p.shoulderR = shrug * 0.88 + chest * 1.4 + Math.max(0, weight) * 0.8;
  }
}
