// STORAGE — small notes in the player's own browser: settings and the save.
// Some viewers forbid this, and then the game simply forgets. It must never crash because of it.

export function readNote(name: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(name) ?? "null");
  } catch {
    return null;
  }
}

/** @returns false if it couldn't be kept */
export function writeNote(name: string, value: unknown): boolean {
  try {
    localStorage.setItem(name, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeNote(name: string): void {
  try {
    localStorage.removeItem(name);
  } catch {
    // nothing to remove
  }
}
