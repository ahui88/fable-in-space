// LIFELIKE — the bodies in the pack are built like superheroes. This makes people of them.
//
// Anthony's choice (2026-12-25): more realistic. Everyone gets leaner, eyes get a little
// smaller, and the heavy frown goes. What a look asks for still counts: a strong hero is
// strong, just not a statue. No Babylon in here.

import type { Look } from "../config/looks";

const USUAL = { brows: 0.9, eyes: 0.1, nose: 0.3, round: 0.2, smile: 0.2 };

export function lifelike(look: Look): Look {
  // -1 stays, 1 becomes 0.55: the strongest arms shrink the most.
  const build = look.build > -0.3 ? -0.3 + (look.build + 0.3) * 0.65 : look.build;
  return { ...look, build, face: { ...USUAL, ...look.face } };
}

/** Where the eyes are on the man's body, and how much smaller they get. */
const EYE = { x: 0.032, y: 1.706, z: 0.08, size: 0.026, by: -0.12 };

/** @param drop how much lower this body's face sits than the man's */
export function calmEyes(at: Float32Array, drop: number): Float32Array {
  for (let v = 0; v < at.length; v += 3) {
    if (at[v + 1] < 1.6) continue;
    const side = at[v] < 0 ? -1 : 1;
    const d = [at[v] - EYE.x * side, at[v + 1] - (EYE.y - drop), at[v + 2] - EYE.z];
    const far = Math.hypot(...d) / EYE.size;
    const share = EYE.by * (far < 0.8 ? 1 : Math.exp(-(((far - 0.8) / 0.55) ** 2)));
    for (let k = 0; k < 3; k++) at[v + k] += d[k] * share * (k === 2 ? 0.6 : 1);
  }
  return at;
}
