// ─────────────────────────────────────────────────────────────────────────────
// SAVE — one save file in the player's browser.
//
// It carries a version number from day one. When the game changes shape later, we add
// a step to MIGRATIONS that turns an old save into a new one, instead of losing it.
// ─────────────────────────────────────────────────────────────────────────────

import type { Upgrades } from "../combat/upgrades";
import type { XpPools } from "../combat/xp";
import { readNote, removeNote, writeNote } from "../core/storage";
import { StoryState } from "./story";

let NOTE = "fable-in-space.save";
/** From now on, load and save the playtest's own adventure. Call it before anything is read. */
export const useTestSave = (): void => void (NOTE = "fable-in-space.playtest");
export const SAVE_VERSION = 1;

export interface SaveFile {
  version: number;
  /** When, in milliseconds since 1970. */
  at: number;
  /** Seconds played. */
  played: number;
  story: unknown;
  xp: unknown;
  upgrades: unknown;
}

/** MIGRATIONS[1] turns a version 1 save into version 2, and so on. */
const MIGRATIONS: Record<number, (old: SaveFile) => SaveFile> = {};

/** @returns null if there's nothing usable */
export function readSave(raw: unknown = readNote(NOTE)): SaveFile | null {
  if (typeof raw !== "object" || raw === null) return null;
  let s = raw as SaveFile;
  if (typeof s.version !== "number" || s.version > SAVE_VERSION || s.version < 1) return null;
  while (s.version < SAVE_VERSION) {
    const step = MIGRATIONS[s.version];
    if (!step) return null;
    s = { ...step(s), version: s.version + 1 };
  }
  return { ...s, played: typeof s.played === "number" && s.played > 0 ? s.played : 0 };
}

export function writeSave(story: StoryState, xp: XpPools, upgrades: Upgrades, played: number): boolean {
  const file: SaveFile = { version: SAVE_VERSION, at: Date.now(), played: Math.round(played), story, xp, upgrades };
  return writeNote(NOTE, file);
}

export const deleteSave = (): void => removeNote(NOTE);
