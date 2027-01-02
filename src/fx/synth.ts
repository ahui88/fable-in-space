// ─────────────────────────────────────────────────────────────────────────────
// SYNTH — music played live by the browser from a few rules, no recordings. What you hear until the recordings (music.ts) are here.
//
// Two bands play the same chords at the same speed: a calm one (plucked strings, a
// whistle) and a fighting one (drums, a driving bass). When a fight starts we only
// turn one down and the other up, so the change always lands on the beat.
// ─────────────────────────────────────────────────────────────────────────────

import type { Mood } from "../config/musicData";

const BEATS_PER_MINUTE = 100;
const STEP = 60 / BEATS_PER_MINUTE / 4; // a sixteenth note
const BAR = 16;

/** Notes count half steps from the A below middle C. */
const hz = (note: number) => 220 * 2 ** (note / 12);
/** One chord per bar: its root and whether it's a sad (minor) one. */
const DUSTY = [[-7, true], [-7, true], [-4, false], [-9, false], [-7, true], [-2, false], [-9, false], [-7, true]] as const;
const HOMELY = [[-9, false], [0, true], [-4, false], [-2, false], [-9, false], [-5, true], [-4, false], [-2, false]] as const;
const SMOKY = [[-7, true], [-2, false], [-9, false], [0, false]] as const;
const VIBES = [[0, 19, 3], [6, 17, 2], [10, 15, 4], [16, 14, 2], [22, 17, 6], [34, 15, 3], [38, 12, 2], [42, 14, 6], [52, 19, 2], [56, 20, 2], [58, 19, 6]] as const;
const CHEERFUL = [[-9, false], [-2, false], [0, true], [-4, false]] as const;
/** The whistle: [step within 4 bars, note, length in steps]. */
const WHISTLE = [[4, 17, 6], [10, 20, 2], [12, 22, 10], [26, 20, 3], [29, 17, 3], [32, 15, 12], [48, 12, 4], [52, 15, 4], [56, 17, 14]] as const;
const JINGLE = [[0, 15, 2], [2, 19, 2], [4, 22, 3], [8, 24, 2], [10, 22, 2], [12, 19, 3], [16, 17, 2], [18, 20, 2], [20, 22, 3], [24, 19, 2], [26, 17, 2], [28, 15, 4]] as const;

export class Synth {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private bands = new Map<Mood, GainNode>();
  private noise!: AudioBuffer;
  private nextAt = 0;
  private step = 0;
  private mood: Mood = "off";
  private level = 0.6;

  /** Call once the browser allows sound. */
  start(ctx: AudioContext, noise: AudioBuffer): void {
    if (this.ctx) return;
    this.ctx = ctx;
    this.noise = noise;
    this.master = ctx.createGain();
    this.master.gain.value = this.level * 0.5;
    this.master.connect(ctx.destination);
    for (const m of ["calm", "fight", "smiling", "home", "lounge"] as const) {
      const g = ctx.createGain();
      g.gain.value = this.mood === m ? 1 : 0;
      g.connect(this.master);
      this.bands.set(m, g);
    }
    this.nextAt = ctx.currentTime + 0.1;
  }

  /** 0..1 */
  set volume(v: number) {
    this.level = v;
    if (this.ctx) this.master.gain.setTargetAtTime(v * 0.5, this.ctx.currentTime, 0.05);
  }

  play(mood: Mood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    if (this.ctx) for (const [m, g] of this.bands) g.gain.setTargetAtTime(m === mood ? 1 : 0, this.ctx.currentTime, m === mood ? 0.25 : 0.6);
  }

  /** Call every frame. Notes are written down a moment ahead, so a slow frame never makes the music stumble. */
  update(): void {
    const { ctx } = this;
    if (!ctx || ctx.state !== "running") return;
    if (this.nextAt < ctx.currentTime) this.nextAt = ctx.currentTime + 0.05; // back from a pause
    while (this.nextAt < ctx.currentTime + 0.3) {
      this.write(this.step++, this.nextAt);
      this.nextAt += STEP;
    }
  }

  private write(step: number, at: number): void {
    const inBar = step % BAR;
    const bar = Math.floor(step / BAR);
    if (this.mood === "calm" || this.mood === "fight") {
      const [root, sad] = DUSTY[bar % DUSTY.length];
      const chord = [0, sad ? 3 : 4, 7, 12, sad ? 15 : 16];
      if (this.mood === "calm") {
        const to = this.bands.get("calm") as GainNode;
        if (inBar === 0 || inBar === 10) this.pluck(to, hz(root - 12), at, 1.6, 0.34);
        // A lazy picking pattern that skips a note now and then.
        const pick = [null, null, 2, null, 3, null, 1, null, 4, null, 2, null, 3, 1, 2, null][inBar];
        if (pick !== null && (step * 7) % 11 > 1) this.pluck(to, hz(root + chord[pick]), at + Math.random() * 0.012, 0.9, 0.17);
        const phrase = step % (BAR * 8);
        if (phrase < BAR * 4) for (const [s, note, length] of WHISTLE) if (s === phrase) this.whistle(to, hz(note - 7), at, length * STEP, 0.055);
      } else {
        const to = this.bands.get("fight") as GainNode;
        if (inBar % 2 === 0) this.buzz(to, hz(root - 24 + (inBar === 14 ? 7 : inBar === 6 ? 12 : 0)), at, STEP * 1.7, 0.3);
        if ([0, 6, 8].includes(inBar)) this.kick(to, at);
        if (inBar === 4 || inBar === 12 || (bar % 4 === 3 && inBar >= 14)) this.hiss(to, at, 0.16, 1800, 0.4);
        if (inBar % 2 === 0) this.hiss(to, at, 0.035, 7500, inBar % 4 === 2 ? 0.15 : 0.08);
        if ([0, 3, 6, 10, 13].includes(inBar)) this.pluck(to, hz(root + chord[(inBar + bar) % 5]), at, 0.35, 0.2);
      }
    } else if (this.mood === "home") {
      // A music box and a slow hum: supper's nearly ready.
      const to = this.bands.get("home") as GainNode;
      const [root, sad] = HOMELY[bar % HOMELY.length];
      const chord = [0, sad ? 3 : 4, 7, 12, 14];
      if (inBar === 0) this.whistle(to, hz(root - 12), at, STEP * 15, 0.05);
      const pick = [0, null, null, 2, null, null, 3, null, 1, null, null, 4, null, 2, null, null][inBar];
      if (pick !== null && (step * 5) % 13 > 1) this.pluck(to, hz(root + 12 + chord[pick]), at, 1.1, 0.12);
      if (inBar === 8 && bar % 2 === 1) this.bell(to, hz(root + 19), at, 1.2, 0.035);
    } else if (this.mood === "lounge") {
      // Walking bass, brushes, and a vibraphone that never goes home.
      const to = this.bands.get("lounge") as GainNode;
      const [root, sad] = SMOKY[bar % SMOKY.length];
      const swing = inBar % 4 === 2 ? STEP * 0.6 : 0;
      if (inBar % 4 === 0) this.pluck(to, hz(root - 24 + [0, sad ? 3 : 4, 7, 9][inBar / 4]), at, 0.55, 0.42);
      if (inBar % 4 === 0 || (inBar % 8 === 6)) this.hiss(to, at + swing, 0.09, 6000, inBar % 8 === 4 ? 0.13 : 0.06);
      if (inBar === 6 || inBar === 14) for (const n of [sad ? 3 : 4, 7, 10]) this.pluck(to, hz(root + n), at + swing, 0.22, 0.09);
      for (const [s, note, length] of VIBES) if (s === step % (BAR * 4)) this.bell(to, hz(note), at, length * STEP + 0.5, 0.055);
    } else if (this.mood === "smiling") {
      const to = this.bands.get("smiling") as GainNode;
      const [root, sad] = CHEERFUL[bar % CHEERFUL.length];
      if (inBar % 8 === 0) this.pluck(to, hz(root - 12), at, 0.5, 0.35);
      if (inBar % 8 === 4) for (const n of [0, sad ? 3 : 4, 7]) this.pluck(to, hz(root + n), at, 0.25, 0.13);
      for (const [s, note, length] of JINGLE) if (s === step % (BAR * 2)) this.bell(to, hz(note), at, length * STEP + 0.35, 0.1);
    }
  }

  // ── Instruments ───────────────────────────────────────────────────────────

  private envelope(to: GainNode, at: number, length: number, volume: number, attack = 0.004): GainNode {
    const g = (this.ctx as AudioContext).createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(volume, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, at + length);
    g.connect(to);
    return g;
  }

  private tone(type: OscillatorType, pitch: number, at: number, length: number, into: AudioNode, detune = 0): OscillatorNode {
    const o = (this.ctx as AudioContext).createOscillator();
    o.type = type;
    o.frequency.value = pitch;
    o.detune.value = detune;
    o.connect(into);
    o.start(at);
    o.stop(at + length);
    return o;
  }

  /** A string: bright for an instant, then dull. */
  private pluck(to: GainNode, pitch: number, at: number, length: number, volume: number): void {
    const g = this.envelope(to, at, length, volume);
    const f = (this.ctx as AudioContext).createBiquadFilter();
    f.type = "lowpass";
    f.Q.value = 1.5;
    f.frequency.setValueAtTime(Math.min(9000, pitch * 9), at);
    f.frequency.exponentialRampToValueAtTime(pitch * 1.6, at + length * 0.5);
    f.connect(g);
    this.tone("sawtooth", pitch, at, length, f, -4);
    this.tone("triangle", pitch, at, length, f, 5).onended = () => g.disconnect();
  }

  private whistle(to: GainNode, pitch: number, at: number, length: number, volume: number): void {
    const ctx = this.ctx as AudioContext;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(volume, at + 0.07);
    g.gain.setValueAtTime(volume, at + Math.max(0.08, length - 0.12));
    g.gain.linearRampToValueAtTime(0, at + length);
    g.connect(to);
    const o = this.tone("sine", pitch * 2, at, length, g);
    o.frequency.setValueAtTime(pitch * 1.94, at);
    o.frequency.linearRampToValueAtTime(pitch * 2, at + 0.08);
    const wobble = ctx.createOscillator();
    const depth = ctx.createGain();
    wobble.frequency.value = 5.4;
    depth.gain.value = pitch * 0.018;
    wobble.connect(depth).connect(o.frequency);
    wobble.start(at + 0.15);
    wobble.stop(at + length);
    o.onended = () => g.disconnect();
  }

  private buzz(to: GainNode, pitch: number, at: number, length: number, volume: number): void {
    const g = this.envelope(to, at, length, volume);
    const f = (this.ctx as AudioContext).createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 520;
    f.connect(g);
    this.tone("sawtooth", pitch, at, length, f, -6);
    this.tone("square", pitch, at, length, f, 6).onended = () => g.disconnect();
  }

  private bell(to: GainNode, pitch: number, at: number, length: number, volume: number): void {
    const g = this.envelope(to, at, length, volume);
    this.tone("sine", pitch * 2, at, length, g, 9); // ever so slightly off
    this.tone("sine", pitch * 5.4, at, length * 0.3, g).onended = () => {};
    this.tone("triangle", pitch, at, length, g).onended = () => g.disconnect();
  }

  private kick(to: GainNode, at: number): void {
    const g = this.envelope(to, at, 0.22, 0.8);
    const o = this.tone("sine", 130, at, 0.22, g);
    o.frequency.exponentialRampToValueAtTime(42, at + 0.12);
    o.onended = () => g.disconnect();
  }

  private hiss(to: GainNode, at: number, length: number, brightness: number, volume: number): void {
    const ctx = this.ctx as AudioContext;
    const g = this.envelope(to, at, length, volume);
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = brightness > 5000 ? "highpass" : "bandpass";
    f.frequency.value = brightness;
    f.Q.value = 0.7;
    n.connect(f).connect(g);
    n.start(at, Math.random() * 0.5, length);
    n.onended = () => g.disconnect();
  }
}
