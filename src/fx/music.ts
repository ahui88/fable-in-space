// ─────────────────────────────────────────────────────────────────────────────
// MUSIC — plays the recorded scores (config/musicData.ts) in layers that always start together.
//
// A score is a few recordings of the same bars: rhythm, brass, a solo. Turning one up or down
// changes the music without ever missing a beat. When the mood needs another score, it comes in
// on the next beat of the one that's playing. Until the recordings are here, the synth plays.
// ─────────────────────────────────────────────────────────────────────────────

import { HEAD, LEAVES, MOODS, SCORES, STING, type Mood, type ScoreId, type Sting } from "../config/musicData";
import { dataUrlBytes } from "../core/dataUrl";
import { Synth } from "./synth";

export type { Mood } from "../config/musicData";

const FILES = import.meta.glob("../assets/music/*.mp3", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
type Tape = Record<string, AudioBuffer>;

/** A score while it's playing. */
interface Playing {
  id: ScoreId;
  tape: Tape;
  out: GainNode;
  layers: Map<string, GainNode>;
  /** When the next round starts, and which one that is. */
  nextAt: number;
  round: number;
  /** When it came in. */
  from: number;
}

export class Music {
  private readonly synth = new Synth();
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  /** Steps back for a sting. */
  private duck!: GainNode;
  private mood: Mood = "off";
  private level = 0.6;
  private now: Playing | null = null;
  private tapes = new Map<ScoreId, Tape | "coming" | "missing">();
  private stings = new Map<Sting, AudioBuffer | "coming">();
  /** So that a score goes on with the next solo when it comes back. */
  private rounds = new Map<ScoreId, number>();

  /** Call once the browser allows sound. */
  start(ctx: AudioContext, noise: AudioBuffer): void {
    if (this.ctx) return;
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.duck = ctx.createGain();
    this.duck.connect(this.master).connect(ctx.destination);
    this.master.gain.value = this.level;
    this.synth.start(ctx, noise);
    this.synth.volume = this.level;
    void this.fetch("fight"); // that one can't be late
    for (const s of ["won", "boss", "down"] as const) void this.fetchSting(s);
    this.change(); // whatever was wanted before there was any sound
  }

  /** 0..1 */
  set volume(v: number) {
    this.level = v;
    this.synth.volume = v;
    if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  /** For tests: what's playing, and what you'd hear of it. */
  get playing(): { score: ScoreId | "synth" | null; mood: Mood } {
    return { score: this.now?.id ?? (this.mood === "off" || !this.ctx ? null : "synth"), mood: this.mood };
  }

  play(mood: Mood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    this.change();
  }

  /** Brings the music in line with the mood: as soon as its score is here. */
  private change(): void {
    const { ctx, mood } = this;
    if (!ctx) return;
    if (mood === "off") {
      this.synth.play("off");
      return this.leave(LEAVES.other);
    }
    const { score, levels } = MOODS[mood];
    const tape = this.tapes.get(score);
    if (!tape) void this.fetch(score);
    if (!tape || typeof tape === "string") {
      this.leave(LEAVES.fight);
      return this.synth.play(mood === "boss" ? "fight" : mood);
    }
    this.synth.play("off");
    if (this.now?.id !== score) {
      const isUrgent = score === "fight";
      const at = this.beat(isUrgent ? 1 : 4);
      this.leave(isUrgent ? LEAVES.fight : LEAVES.other, at);
      const out = ctx.createGain();
      out.connect(this.duck);
      out.gain.setValueAtTime(isUrgent ? 1 : 0.0001, at);
      if (!isUrgent) out.gain.exponentialRampToValueAtTime(1, at + 1.2);
      this.now = { id: score, tape, out, layers: new Map(), nextAt: at, round: this.rounds.get(score) ?? 0, from: at };
      for (const l of SCORES[score].layers) {
        const g = ctx.createGain();
        g.gain.value = levels[l] ?? 0;
        g.connect(out);
        this.now.layers.set(l, g);
      }
      return;
    }
    for (const [l, g] of this.now.layers) g.gain.setTargetAtTime(levels[l] ?? 0, this.beat(1), 0.12);
  }

  /** When the next beat (or the next of four) falls. */
  private beat(every: number): number {
    const ctx = this.ctx as AudioContext;
    const soon = ctx.currentTime + 0.04;
    if (!this.now) return soon;
    const length = SCORES[this.now.id].beat * every;
    return Math.max(soon, this.now.from + Math.ceil((soon - this.now.from) / length) * length);
  }

  private leave(length: number, at = (this.ctx as AudioContext).currentTime): void {
    const old = this.now;
    if (!old) return;
    this.now = null;
    this.rounds.set(old.id, old.round);
    old.out.gain.cancelScheduledValues(at);
    old.out.gain.setTargetAtTime(0, at, length / 3);
    setTimeout(() => old.out.disconnect(), (length * 2 + 1) * 1000);
  }

  /** Call every frame. Rounds are lined up well ahead, so a slow frame never makes the music stumble. */
  update(): void {
    const { ctx, now } = this;
    if (!ctx || ctx.state !== "running") return;
    this.synth.update();
    if (!now) return;
    if (now.nextAt < ctx.currentTime - 1) now.nextAt = ctx.currentTime + 0.05; // back from a long pause
    if (now.nextAt > ctx.currentTime + 1) return;
    const { round, layers, solos } = SCORES[now.id];
    for (const l of layers) this.roll(now.tape[l], now.nextAt, now.layers.get(l) as GainNode);
    const solo = solos[now.round % solos.length];
    if (solo) this.roll(now.tape[solo], now.nextAt, now.out);
    now.nextAt += round;
    now.round++;
  }

  private roll(tape: AudioBuffer | undefined, at: number, to: AudioNode): void {
    if (!tape) return;
    const ctx = this.ctx as AudioContext;
    const s = ctx.createBufferSource();
    s.buffer = tape;
    s.connect(to);
    const late = Math.max(0, ctx.currentTime - at);
    s.start(at + late, HEAD + late);
    s.onended = () => s.disconnect();
  }

  /** A few bars of their own, over everything else. @returns false: the recording isn't here */
  sting(name: Sting): boolean {
    const { ctx } = this;
    const tape = this.stings.get(name);
    if (!ctx || ctx.state !== "running" || !tape || tape === "coming") return false;
    const at = this.beat(1);
    const g = ctx.createGain();
    g.gain.value = STING.level;
    g.connect(this.master);
    this.roll(tape, at, g);
    this.duck.gain.cancelScheduledValues(at);
    this.duck.gain.setTargetAtTime(STING.duck, at, 0.04);
    this.duck.gain.setTargetAtTime(1, at + STING.for[name], STING.back / 3);
    return true;
  }

  private async read(name: string): Promise<AudioBuffer> {
    const url = FILES[`../assets/music/${name}.mp3`];
    const bytes = dataUrlBytes(url);
    const data = bytes ? (bytes.slice().buffer as ArrayBuffer) : await (await fetch(url)).arrayBuffer();
    return (this.ctx as AudioContext).decodeAudioData(data);
  }

  private async fetch(id: ScoreId): Promise<void> {
    if (this.tapes.has(id)) return;
    this.tapes.set(id, "coming");
    const names = [...new Set([...SCORES[id].layers, ...SCORES[id].solos.filter(Boolean)])];
    try {
      const all = await Promise.all(names.map((n) => this.read(`${id}-${n}`)));
      this.tapes.set(id, Object.fromEntries(names.map((n, i) => [n, all[i]])));
      // Unpacked music is big. Keep the fight, this one, and the one before it
      const kept = [...this.tapes.keys()].filter((k) => k !== "fight" && k !== id && k !== this.now?.id && typeof this.tapes.get(k) === "object");
      for (const k of kept.slice(0, -1)) this.tapes.delete(k);
      if (this.mood !== "off" && MOODS[this.mood].score === id) this.change();
    } catch (e) {
      this.tapes.set(id, "missing");
      console.warn(`The score "${id}" didn't load. The synth goes on`, e);
    }
  }
  private async fetchSting(name: Sting): Promise<void> {
    if (this.stings.has(name)) return;
    this.stings.set(name, "coming");
    try {
      this.stings.set(name, await this.read(`sting-${name}`));
    } catch {
      this.stings.delete(name);
    }
  }
}
