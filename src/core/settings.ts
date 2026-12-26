// SETTINGS — what the player can change, remembered between visits.

import { Bindings } from "./bindings";
import { clamp } from "./math";
import { readNote, writeNote } from "./storage";

/** "auto" starts with everything on, and takes things away if the game gets slow. */
export type GraphicsChoice = "auto" | "full" | "light";

const NOTE = "fable-in-space.settings";

export class Settings {
  /** 1 = as designed. */
  lookSpeed = 1;
  invertY = false;
  /** 0..1 */
  sound = 0.8;
  music = 0.6;
  /** Good and evil change how the world looks. */
  moralView = true;
  graphics: GraphicsChoice = "auto";
  bindings: Bindings;

  constructor(saved: unknown = readNote(NOTE)) {
    const s = (typeof saved === "object" && saved !== null ? saved : {}) as Record<string, unknown>;
    const number = (key: string, fallback: number, low: number, high: number) => (typeof s[key] === "number" && Number.isFinite(s[key]) ? clamp(s[key] as number, low, high) : fallback);
    this.lookSpeed = number("lookSpeed", 1, 0.2, 3);
    this.sound = number("sound", 0.8, 0, 1);
    this.music = number("music", 0.6, 0, 1);
    this.invertY = s.invertY === true;
    this.moralView = s.moralView !== false;
    if (s.graphics === "full" || s.graphics === "light") this.graphics = s.graphics;
    this.bindings = new Bindings(s.keys);
  }

  save(): boolean {
    const { lookSpeed, invertY, sound, music, moralView, graphics, bindings } = this;
    return writeNote(NOTE, { lookSpeed, invertY, sound, music, moralView, graphics, keys: bindings.toJSON() });
  }
}
