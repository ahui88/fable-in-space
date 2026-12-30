// TRIAL — the preview's shortcuts: see him older, patched up or dressed up without playing for hours.
// Only for looking. Nothing of this is saved, and the rules of the game don't know about it.
import { TRANSFORM as T } from "../config/transformData";
import { clamp } from "../core/math";
import type { Outfit } from "../hero/heroLook";
import type { Transformation } from "../story/transformation";

const AGES = [null, 38, 52, 60, 70] as const;
const PARTS = [null, 1, 2, 3, 4, 5, 6] as const;
const CLOTHES = [null, "tuxedo", "goldSuit"] as const;
const after = <A>(list: readonly A[], now: A): A => list[(list.indexOf(now) + 1) % list.length];
const share = (v: number, { from, to }: { from: number; to: number }) => clamp((v - from) / (to - from), 0, 1);

export const trial = {
  years: null as (typeof AGES)[number],
  /** So many visits to Dr. Maybe. */
  parts: null as (typeof PARTS)[number],
  outfit: null as Outfit | null,
  next(what: "years" | "parts" | "outfit"): void {
    if (what === "years") this.years = after(AGES, this.years);
    else if (what === "parts") this.parts = after(PARTS, this.parts);
    else this.outfit = after(CLOTHES, this.outfit);
  },
  /** Him, at the age you picked. */
  aged(t: Transformation): Transformation {
    const { years } = this;
    if (years === null) return t;
    return { ...t, years, old: share(years, T.old), gray: share(years, T.gray), beard: years >= T.beardFrom, build: Math.max(t.build, years >= 52 ? 0.8 : 0.1) };
  },
};
