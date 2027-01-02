// ─────────────────────────────────────────────────────────────────────────────
// SOUNDS (issue #10). Recorded effects from soundSheet.ts. Until they're here, or where one is
// missing, the browser makes its own from scratch:
//
// Two ingredients: a tone that slides from one pitch to another, and a burst of
// filtered noise. A short, falling mix of both makes a surprisingly good hit.
// Music works the same way, see music.ts.
// ─────────────────────────────────────────────────────────────────────────────

import { AMBIENCE, type AmbienceId } from "../config/ambienceData";
import { Music } from "./music";
import { readSound, SoundSheet } from "./soundSheet";

interface Layer {
  /** Tone shape, or "noise". */
  type: OscillatorType | "noise";
  /** Pitch (or noise brightness) in Hz at the start and end. */
  from: number;
  to: number;
  length: number;
  volume: number;
  delay?: number;
}

const RECIPES = {
  swing: [{ type: "noise", from: 900, to: 2600, length: 0.13, volume: 0.25 }],
  heavySwing: [{ type: "noise", from: 400, to: 1900, length: 0.24, volume: 0.4 }],
  charge: [{ type: "sawtooth", from: 90, to: 320, length: 0.34, volume: 0.1 }],
  hit: [
    { type: "noise", from: 3200, to: 500, length: 0.09, volume: 0.5 },
    { type: "square", from: 210, to: 90, length: 0.08, volume: 0.22 },
  ],
  heavyHit: [
    { type: "noise", from: 2400, to: 200, length: 0.2, volume: 0.7 },
    { type: "triangle", from: 160, to: 42, length: 0.26, volume: 0.7 },
  ],
  shot: [
    { type: "sawtooth", from: 1250, to: 260, length: 0.1, volume: 0.16 },
    { type: "noise", from: 5000, to: 1500, length: 0.04, volume: 0.12 },
  ],
  /** Return to Sender: the beep of a till, and what comes after it. */
  scan: [
    { type: "square", from: 2100, to: 2060, length: 0.045, volume: 0.07 },
    { type: "sawtooth", from: 1100, to: 240, length: 0.1, volume: 0.14 },
    { type: "noise", from: 5000, to: 1500, length: 0.04, volume: 0.12 },
  ],
  /** Formal Complaint: a stamp coming down on a desk, next door to a cannon. */
  complaint: [
    { type: "triangle", from: 190, to: 48, length: 0.22, volume: 0.6 },
    { type: "noise", from: 2600, to: 240, length: 0.16, volume: 0.5 },
    { type: "square", from: 900, to: 620, length: 0.03, volume: 0.1 },
  ],
  splash: [
    { type: "noise", from: 1300, to: 260, length: 0.26, volume: 0.55 },
    { type: "sine", from: 240, to: 90, length: 0.16, volume: 0.4 },
    { type: "sine", from: 420, to: 760, length: 0.07, volume: 0.12, delay: 0.1 },
  ],
  zip: [
    { type: "sawtooth", from: 1500, to: 380, length: 0.09, volume: 0.14 },
    { type: "triangle", from: 640, to: 300, length: 0.08, volume: 0.16 },
  ],
  /** Kind Regards: polite, then not. */
  regards: [
    { type: "sine", from: 1320, to: 1310, length: 0.14, volume: 0.14 },
    { type: "sine", from: 1760, to: 1750, length: 0.18, volume: 0.09, delay: 0.05 },
    { type: "triangle", from: 900, to: 240, length: 0.1, volume: 0.16 },
  ],
  /** Another blaster. */
  swap: [
    { type: "noise", from: 2400, to: 1200, length: 0.05, volume: 0.16 },
    { type: "square", from: 300, to: 420, length: 0.05, volume: 0.07, delay: 0.06 },
  ],
  enemyShot: [{ type: "square", from: 620, to: 170, length: 0.16, volume: 0.12 }],
  warning: [{ type: "square", from: 480, to: 760, length: 0.12, volume: 0.09 }],
  overheat: [
    { type: "noise", from: 6000, to: 900, length: 0.7, volume: 0.28 },
    { type: "square", from: 330, to: 160, length: 0.22, volume: 0.12 },
  ],
  dodge: [{ type: "noise", from: 1500, to: 350, length: 0.2, volume: 0.28 }],
  hurt: [
    { type: "sawtooth", from: 230, to: 70, length: 0.2, volume: 0.32 },
    { type: "noise", from: 1300, to: 300, length: 0.12, volume: 0.35 },
  ],
  guard: [{ type: "noise", from: 1800, to: 3800, length: 0.08, volume: 0.2 }],
  parry: [
    { type: "triangle", from: 1900, to: 1700, length: 0.5, volume: 0.4 },
    { type: "triangle", from: 2850, to: 2500, length: 0.35, volume: 0.22 },
    { type: "noise", from: 7000, to: 1800, length: 0.12, volume: 0.6 },
  ],
  clang: [
    { type: "triangle", from: 760, to: 640, length: 0.16, volume: 0.35 },
    { type: "noise", from: 4200, to: 1600, length: 0.07, volume: 0.35 },
  ],
  shieldBreak: [
    { type: "triangle", from: 620, to: 180, length: 0.4, volume: 0.5 },
    { type: "noise", from: 5200, to: 400, length: 0.35, volume: 0.7 },
  ],
  danger: [
    { type: "sawtooth", from: 150, to: 95, length: 0.4, volume: 0.28 },
    { type: "square", from: 300, to: 190, length: 0.3, volume: 0.1, delay: 0.05 },
  ],
  rage: [
    { type: "sawtooth", from: 70, to: 190, length: 0.9, volume: 0.5 },
    { type: "noise", from: 300, to: 1500, length: 0.9, volume: 0.5 },
  ],
  death: [
    { type: "square", from: 520, to: 48, length: 0.34, volume: 0.2 },
    { type: "noise", from: 4000, to: 180, length: 0.36, volume: 0.45 },
  ],
  bark: [
    { type: "sawtooth", from: 420, to: 210, length: 0.09, volume: 0.22 },
    { type: "noise", from: 1500, to: 600, length: 0.07, volume: 0.25 },
    { type: "sawtooth", from: 460, to: 200, length: 0.1, volume: 0.2, delay: 0.17 },
  ],
  dig: [
    { type: "noise", from: 900, to: 300, length: 0.14, volume: 0.35 },
    { type: "noise", from: 1000, to: 280, length: 0.14, volume: 0.35, delay: 0.2 },
    { type: "triangle", from: 900, to: 1500, length: 0.25, volume: 0.25, delay: 0.42 },
  ],
  slots: [
    { type: "square", from: 660, to: 700, length: 0.06, volume: 0.08 },
    { type: "square", from: 780, to: 820, length: 0.06, volume: 0.08, delay: 0.1 },
    { type: "square", from: 920, to: 980, length: 0.1, volume: 0.08, delay: 0.2 },
  ],
  engine: [
    { type: "sawtooth", from: 50, to: 170, length: 2.2, volume: 0.28 },
    { type: "noise", from: 200, to: 2600, length: 2.4, volume: 0.3 },
  ],
  /** Two dry hinges and a slap of wood. */
  hinge: [{ type: "triangle", from: 520, to: 340, length: 0.16, volume: 0.05 }, { type: "triangle", from: 360, to: 610, length: 0.2, volume: 0.045, delay: 0.17 }, { type: "noise", from: 900, to: 260, length: 0.09, volume: 0.16, delay: 0.06 }],
  /** A hatch in the street, a motor, and a cheerful note from the Company. */
  sign: [{ type: "noise", from: 500, to: 1400, length: 0.16, volume: 0.16 }, { type: "sawtooth", from: 85, to: 150, length: 0.75, volume: 0.07, delay: 0.1 }, { type: "sine", from: 1047, to: 1047, length: 0.5, volume: 0.07, delay: 0.88 }, { type: "sine", from: 1319, to: 1319, length: 0.6, volume: 0.06, delay: 1.0 }],
  /** A bell over a shop door. */
  bell: [{ type: "sine", from: 2350, to: 2330, length: 0.7, volume: 0.05 }, { type: "sine", from: 3920, to: 3900, length: 0.4, volume: 0.022 }, { type: "sine", from: 2350, to: 2335, length: 0.8, volume: 0.035, delay: 0.16 }, { type: "triangle", from: 240, to: 170, length: 0.12, volume: 0.05, delay: 0.02 }],
  /** Doors in a rail: one goes, one thinks about it. */
  slide: [{ type: "noise", from: 700, to: 1500, length: 0.28, volume: 0.13 }, { type: "triangle", from: 95, to: 60, length: 0.09, volume: 0.2, delay: 0.27 }, { type: "triangle", from: 300, to: 330, length: 0.45, volume: 0.03, delay: 0.3 }, { type: "noise", from: 700, to: 1300, length: 0.16, volume: 0.1, delay: 0.85 }],
  door: [{ type: "noise", from: 2600, to: 500, length: 0.35, volume: 0.25 }, { type: "triangle", from: 180, to: 90, length: 0.2, volume: 0.3, delay: 0.25 }],
  // Two people clear their throats
  interns: [
    { type: "triangle", from: 330, to: 494, length: 0.16, volume: 0.24 },
    { type: "triangle", from: 440, to: 659, length: 0.2, volume: 0.24, delay: 0.09 },
    { type: "noise", from: 900, to: 3200, length: 0.22, volume: 0.14 },
  ],
  clockOut: [
    { type: "triangle", from: 659, to: 440, length: 0.14, volume: 0.18 },
    { type: "triangle", from: 494, to: 294, length: 0.2, volume: 0.18, delay: 0.09 },
  ],
  wellReady: [{ type: "sine", from: 240, to: 360, length: 0.12, volume: 0.2 }],
  wellAway: [{ type: "sine", from: 330, to: 200, length: 0.12, volume: 0.16 }],
  throwWell: [{ type: "sine", from: 190, to: 520, length: 0.24, volume: 0.35 }],
  // Water going down a very big drain
  well: [
    { type: "sine", from: 62, to: 190, length: 2, volume: 0.5 },
    { type: "noise", from: 260, to: 1500, length: 2, volume: 0.3 },
    { type: "triangle", from: 96, to: 240, length: 1.8, volume: 0.16, delay: 0.2 },
  ],
  pop: [
    { type: "noise", from: 2600, to: 90, length: 0.6, volume: 0.8 },
    { type: "sine", from: 170, to: 28, length: 0.6, volume: 0.9 },
  ],
  perfect: [
    { type: "triangle", from: 880, to: 1320, length: 0.18, volume: 0.3 },
    { type: "triangle", from: 1320, to: 1760, length: 0.25, volume: 0.25, delay: 0.08 },
  ],
  buy: [
    { type: "square", from: 660, to: 660, length: 0.07, volume: 0.12 },
    { type: "square", from: 990, to: 990, length: 0.16, volume: 0.12, delay: 0.07 },
  ],
  gate: [
    { type: "sawtooth", from: 420, to: 60, length: 0.5, volume: 0.16 },
    { type: "noise", from: 3000, to: 300, length: 0.4, volume: 0.3 },
  ],
  coins: [
    { type: "triangle", from: 1560, to: 1540, length: 0.09, volume: 0.22 },
    { type: "triangle", from: 2080, to: 2060, length: 0.2, volume: 0.22, delay: 0.07 },
  ],
  deedGood: [
    { type: "triangle", from: 523, to: 523, length: 0.2, volume: 0.22 },
    { type: "triangle", from: 784, to: 784, length: 0.4, volume: 0.22, delay: 0.12 },
  ],
  deedEvil: [
    { type: "sawtooth", from: 196, to: 185, length: 0.3, volume: 0.14 },
    { type: "sawtooth", from: 139, to: 131, length: 0.5, volume: 0.16, delay: 0.14 },
  ],
  quest: [
    { type: "triangle", from: 392, to: 392, length: 0.16, volume: 0.24 },
    { type: "triangle", from: 523, to: 523, length: 0.16, volume: 0.24, delay: 0.13 },
    { type: "triangle", from: 659, to: 659, length: 0.5, volume: 0.26, delay: 0.26 },
  ],
  click: [{ type: "square", from: 880, to: 700, length: 0.04, volume: 0.08 }],
  step: [{ type: "noise", from: 700, to: 220, length: 0.07, volume: 0.1 }],
  knockout: [{ type: "triangle", from: 300, to: 55, length: 0.95, volume: 0.45 }],
  wave: [
    { type: "square", from: 330, to: 330, length: 0.12, volume: 0.12 },
    { type: "square", from: 495, to: 495, length: 0.2, volume: 0.12, delay: 0.14 },
  ],
  cleared: [
    { type: "triangle", from: 440, to: 440, length: 0.12, volume: 0.3 },
    { type: "triangle", from: 554, to: 554, length: 0.12, volume: 0.3, delay: 0.12 },
    { type: "triangle", from: 659, to: 659, length: 0.3, volume: 0.3, delay: 0.24 },
  ],
} satisfies Record<string, Layer[]>;

/** Only recorded: without the recording you hear nothing. */
const RECORDED_ONLY = ["servo", "stepWood", "stepStone", "stepMetal"] as const;
/** For tests. */
export const SOUND_NAMES: string[] = [...Object.keys(RECIPES), ...RECORDED_ONLY];
export type SoundName = keyof typeof RECIPES | (typeof RECORDED_ONLY)[number];

export class Sounds {
  readonly music = new Music();
  private isMuted = false;
  private levels = { sound: 0.8, music: 0.6 };
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private noise!: AudioBuffer;
  private lastPlayed = new Map<SoundName, number>();
  private readonly sheet = new SoundSheet();
  private place: { id: AmbienceId; out: GainNode; nextAt: number } | null = null;
  private tapes = new Map<AmbienceId, AudioBuffer | null>();
  private wanted: AmbienceId | null = null;
  private room!: GainNode;

  /** Whoever wants to know: a controller shakes along. */
  onPlay: (name: SoundName, near: number) => void = () => {};

  get muted(): boolean {
    return this.isMuted;
  }

  set muted(yes: boolean) {
    this.isMuted = yes;
    this.setLevels(this.levels.sound, this.levels.music);
  }

  /** Both 0..1, from the settings. */
  setLevels(sound: number, music: number): void {
    this.levels = { sound, music };
    if (this.ctx) this.out.gain.value = this.isMuted ? 0 : sound * 0.62; // the place you're in, too
    this.music.volume = this.isMuted ? 0 : music;
  }

  /** Browsers only allow sound after a click, so call this from one. */
  unlock(): void {
    if (this.ctx) {
      void this.ctx.resume().catch(() => {});
      return;
    }
    try {
      this.ctx = new AudioContext();
    } catch {
      return; // no audio here: the game just stays silent
    }
    this.out = this.ctx.createGain();
    // Nobody wants a caper from a tab they left, least of all during a phone call
    document.addEventListener("visibilitychange", () => void (document.hidden ? this.ctx?.suspend() : this.ctx?.resume())?.catch(() => {}));
    const limiter = this.ctx.createDynamicsCompressor(); // keeps big fights from getting harsh
    this.out.connect(limiter).connect(this.ctx.destination);
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.room = this.ctx.createGain();
    this.room.connect(this.out);
    void this.sheet.load(this.ctx);
    this.music.start(this.ctx, this.noise);
    this.setLevels(this.levels.sound, this.levels.music);
  }

  /** What you hear behind everything else. Call every frame. @param quiet a fight or a talk: it steps back */
  ambience(id: AmbienceId | null, quiet: boolean): void {
    this.wanted = id;
    const { ctx } = this;
    if (!ctx || ctx.state !== "running") return;
    this.room.gain.setTargetAtTime(quiet ? 0.45 : 1, ctx.currentTime, 0.6);
    if (this.place && this.place.id !== id) {
      const { out } = this.place;
      out.gain.setTargetAtTime(0, ctx.currentTime, 0.5);
      setTimeout(() => out.disconnect(), 4000);
      this.place = null;
    }
    if (!id) return;
    if (!this.tapes.has(id)) {
      this.tapes.set(id, null);
      void readSound(ctx, `place-${id}`).then((t) => t && this.tapes.set(id, t)).catch(() => {});
    }
    const tape = this.tapes.get(id);
    if (!tape) return;
    if (!this.place) {
      const out = ctx.createGain();
      out.gain.value = AMBIENCE[id].loud;
      out.connect(this.room);
      this.place = { id, out, nextAt: ctx.currentTime + 0.05 };
    }
    const p = this.place;
    if (p.nextAt > ctx.currentTime + 0.5) return;
    // Each round fades in while the last one fades out: the fades are in the recording
    const s = ctx.createBufferSource();
    s.buffer = tape;
    s.connect(p.out);
    s.start(Math.max(ctx.currentTime, p.nextAt));
    p.nextAt = Math.max(ctx.currentTime, p.nextAt) + tape.duration - AMBIENCE[id].fade;
  }
  /** For tests. */
  get hears(): { place: AmbienceId | null; recorded: boolean } {
    return { place: this.place?.id ?? this.wanted, recorded: this.sheet.isReady };
  }

  /** @param near 0 to 1: how loud, for something far away @param pan -1 left .. 1 right */
  play(name: SoundName, near = 1, pan = 0): void {
    this.onPlay(name, near);
    if (!this.ctx || this.isMuted || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    if (now - (this.lastPlayed.get(name) ?? -1) < 0.03) return; // two at once is just louder
    this.lastPlayed.set(name, now);
    if (this.sheet.play(this.ctx, name, this.out, near * 1.5, pan)) return;
    if (!(name in RECIPES)) return;
    const detune = 0.94 + Math.random() * 0.12; // never quite the same twice
    for (const layer of RECIPES[name as keyof typeof RECIPES] as Layer[]) this.playLayer(near < 1 ? { ...layer, volume: layer.volume * near } : layer, now + (layer.delay ?? 0), detune);
  }

  /** One syllable of nobody's language, at someone's own pitch. */
  mumble(pitch: number): void {
    if (!this.ctx || this.isMuted || this.ctx.state !== "running") return;
    const p = pitch * (0.85 + Math.random() * 0.35);
    this.playLayer({ type: "square", from: p, to: p * (0.8 + Math.random() * 0.35), length: 0.055, volume: 0.045 }, this.ctx.currentTime, 1);
    this.playLayer({ type: "triangle", from: p * 2, to: p * 1.8, length: 0.06, volume: 0.09 }, this.ctx.currentTime, 1);
  }

  private playLayer(l: Layer, at: number, detune: number): void {
    const ctx = this.ctx as AudioContext;
    const end = at + l.length;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(l.volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, end);
    gain.connect(this.out);

    const slide = (p: AudioParam) => {
      p.setValueAtTime(l.from * detune, at);
      p.exponentialRampToValueAtTime(l.to * detune, end);
    };
    let source: AudioScheduledSourceNode;
    if (l.type === "noise") {
      const n = ctx.createBufferSource();
      n.buffer = this.noise;
      n.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 0.8;
      slide(filter.frequency);
      n.connect(filter).connect(gain);
      source = n;
    } else {
      const o = ctx.createOscillator();
      o.type = l.type;
      slide(o.frequency);
      o.connect(gain);
      source = o;
    }
    source.onended = () => gain.disconnect();
    source.start(at);
    source.stop(end);
  }
}
