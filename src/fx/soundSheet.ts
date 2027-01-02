// SOUND SHEET — every recorded effect, cut out of one file (scripts/sounds/). And what you hear in the background of a place.

import sheet from "../config/effectSheet.json";
import { dataUrlBytes } from "../core/dataUrl";

const FILES = import.meta.glob("../assets/sounds/*.mp3", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const CUTS = sheet as unknown as Record<string, [start: number, length: number][]>;

export async function readSound(ctx: AudioContext, name: string): Promise<AudioBuffer | null> {
  const url = FILES[`../assets/sounds/${name}.mp3`];
  if (!url) return null;
  const bytes = dataUrlBytes(url);
  return ctx.decodeAudioData(bytes ? (bytes.slice().buffer as ArrayBuffer) : await (await fetch(url)).arrayBuffer());
}

export class SoundSheet {
  private tape: AudioBuffer | null = null;
  private last = new Map<string, number>();

  async load(ctx: AudioContext): Promise<void> {
    try {
      this.tape = await readSound(ctx, "effects");
    } catch (e) {
      console.warn("The recorded effects didn't load. The old ones go on", e);
    }
  }

  get isReady(): boolean {
    return this.tape !== null;
  }

  /** @returns false: there's no recording of that */
  play(ctx: AudioContext, name: string, to: AudioNode, loud: number, pan = 0): boolean {
    const cuts = CUTS[name];
    if (!this.tape || !cuts) return false;
    // Never the same one twice in a row
    let i = Math.floor(Math.random() * cuts.length);
    if (cuts.length > 1 && i === this.last.get(name)) i = (i + 1) % cuts.length;
    this.last.set(name, i);
    const [start, length] = cuts[i];
    const s = ctx.createBufferSource();
    s.buffer = this.tape;
    s.playbackRate.value = 0.96 + Math.random() * 0.08;
    const g = ctx.createGain();
    g.gain.value = loud;
    s.connect(g);
    let end: AudioNode = g;
    if (pan !== 0 && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      end = p;
    }
    end.connect(to);
    // A breath more on both sides: browsers don't agree to the millisecond on where an mp3 begins
    s.start(ctx.currentTime, Math.max(0, start - 0.015), length + 0.06);
    s.onended = () => end.disconnect();
    return true;
  }
}
