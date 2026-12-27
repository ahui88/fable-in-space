// ─────────────────────────────────────────────────────────────────────────────
// SWORD FOLD — where every plate of the sword is while it folds up or springs open.
//
// Think of a carpenter's ruler. Each plate hangs on the one before it by a joint in the
// gap between them. Folding turns the tip back onto its neighbor, then those two onto the
// next, and so on: a wave from the tip to the hand. Every folded plate is a bit smaller
// than the one it lies on, so the whole stack fits into the first plate, and that one
// slides into the hilt. (A real one couldn't shrink. Nobody will ask.)
//
// Only math, no Babylon. swordModel.ts moves the real plates.
// ─────────────────────────────────────────────────────────────────────────────

/** The same numbers as in scripts/sword/model.py. */
export const PLATES = 10;
/** From one plate to the next, and the gap in between. Meters. */
export const STEP = 0.094;
/** Where the wire comes out of its plate. */
export const WIRE_FROM = 0.0874;
const GAP = 0.0066;
/** These two only exist with the longer blade. */
const EXTRA = [8, 9];
/** Where the first plate begins, measured from the hand. */
const BASE = 0.153;
/** The slight curve of the open sword: radians per joint, away from the edge. */
const CURVE = 0.005;
const THICK = 0.013;
/** Every folded plate is this much smaller than the one it lies on. */
const NEST = 0.93;
/** Part of the whole movement in which the joints fold, and how long one joint takes. The rest is sliding into the hilt. */
const FOLDING = 0.8;
const ONE_JOINT = 0.34;

export interface PlatePlace {
  /** Which plate, 1 = next to the hilt, 10 = the tip. */
  plate: number;
  /** Its beginning, as seen from the hand: sideways, toward the edge, and along the blade. */
  x: number;
  y: number;
  z: number;
  /** Radians it has turned away from pointing straight ahead. */
  turn: number;
  /** 1 = full size, 0 = not there. */
  size: number;
  /** How far the joint after it is folded. The wire in the gap pulls in as it does. */
  folded: number;
}

const smooth = (t: number) => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};

/**
 * @param open 0 = folded away inside the hilt, 1 = a sword
 * @param isLong with the two extra plates
 * @param spread extra meters in every gap
 */
export function foldSword(open: number, isLong: boolean, spread = 0): PlatePlace[] {
  const closed = 1 - Math.min(1, Math.max(0, open));
  const order: number[] = [];
  for (let i = 1; i <= PLATES; i++) if (isLong || !EXTRA.includes(i)) order.push(i);
  const joints = order.length - 1;
  const slide = smooth((closed - (FOLDING - 0.08)) / (1 - FOLDING + 0.08));

  let [x, y, turn, size] = [0, 0, 0, 1 - 0.5 * slide];
  let z = BASE - slide * 0.12;
  const out: PlatePlace[] = [];
  order.forEach((plate, k) => {
    out.push({ plate, x, y, z, turn, size: closed >= 1 ? 0 : size, folded: 0 });
    if (k === joints) return;
    // The joint after this plate. The one at the tip starts first.
    const starts = ((joints - 1 - k) / Math.max(1, joints - 1)) * (FOLDING - ONE_JOINT);
    const fold = smooth((closed - starts) / ONE_JOINT);
    out[k].folded = fold;
    const side = k % 2 === 0 ? 1 : -1;
    const toJoint = (STEP - GAP / 2 + (spread / 2) * (1 - fold)) * size;
    y -= Math.sin(turn) * toJoint;
    z += Math.cos(turn) * toJoint;
    turn += side * fold * Math.PI + CURVE * (1 - fold);
    size *= 1 + (NEST - 1) * fold;
    x += side * Math.sin(fold * Math.PI) * THICK; // around its neighbor, not through it
    const fromJoint = (GAP / 2 + (spread / 2) * (1 - fold)) * size;
    y -= Math.sin(turn) * fromJoint;
    z += Math.cos(turn) * fromJoint;
  });
  return out;
}

/** How far the tip is from the hand when the sword is open. */
export function swordLength(isLong: boolean, spread = 0): number {
  const tip = foldSword(1, isLong, spread)[isLong ? PLATES - 1 : PLATES - 1 - EXTRA.length];
  return tip.z + STEP - GAP;
}
