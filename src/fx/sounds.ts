// ─────────────────────────────────────────────────────────────────────────────
// SOUNDS (issue #10) — made from scratch by the browser, no audio files.
//
// Two ingredients: a tone that slides from one pitch to another, and a burst of
// filtered noise. A short, falling mix of both makes a surprisingly good hit.
// Fuller sound design and music come in Milestone 3.
// ─────────────────────────────────────────────────────────────────────────────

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
  throwWell: [{ type: "sine", from: 190, to: 520, length: 0.24, volume: 0.35 }],
  well: [{ type: "sine", from: 62, to: 190, length: 2, volume: 0.55 }],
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

export type SoundName = keyof typeof RECIPES;

export class Sounds {
  muted = false;
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private noise!: AudioBuffer;
  private lastPlayed = new Map<SoundName, number>();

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
    this.out.gain.value = 0.5;
    const limiter = this.ctx.createDynamicsCompressor(); // keeps big fights from getting harsh
    this.out.connect(limiter).connect(this.ctx.destination);
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  play(name: SoundName): void {
    if (!this.ctx || this.muted || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    if (now - (this.lastPlayed.get(name) ?? -1) < 0.03) return; // two at once is just louder
    this.lastPlayed.set(name, now);
    const detune = 0.94 + Math.random() * 0.12; // never quite the same twice
    for (const layer of RECIPES[name] as Layer[]) this.playLayer(layer, now + (layer.delay ?? 0), detune);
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
