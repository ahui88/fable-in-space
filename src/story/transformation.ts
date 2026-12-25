// ─────────────────────────────────────────────────────────────────────────────
// TRANSFORMATION — turns what you've done into what you look like.
//
// The body is never stored. It follows from the upgrades you own and the morals you
// have, every time. So a save can't contain a wrong body, and a refund undoes it.
// No engine code in here.
// ─────────────────────────────────────────────────────────────────────────────

import type { Upgrades } from "../combat/upgrades";
import type { Style } from "../combat/xp";
import { TRANSFORM as T, type Trait } from "../config/transformData";
import { UPGRADES } from "../config/upgradeData";
import { clamp } from "../core/math";

export interface Transformation {
  years: number;
  /** 0..1: how much of each tree you own, by price. */
  trees: Record<Style, number>;
  /** -1 thin .. 1 very strong */
  build: number;
  /** 0 grown up .. 1 old */
  old: number;
  gray: number;
  beard: boolean;
  /** 1 = normal height */
  tall: number;
  /** 0..1. At most one of them is above 0. */
  good: number;
  evil: number;
}

/** What an upgrade costs you in years. Never free. */
export const yearsFor = (cost: number): number => Math.max(1, Math.round(cost / T.xpPerYear));

const share = (value: number, { from, to }: { from: number; to: number }) => clamp((value - from) / (to - from), 0, 1);

/** @param morals -100 evil .. 100 good */
export function transform(owned: Pick<Upgrades, "has">, morals: number): Transformation {
  const mine = UPGRADES.filter((u) => owned.has(u.id));
  const spent = (list: typeof UPGRADES, style: Style) => list.filter((u) => u.style === style).reduce((sum, u) => sum + u.cost, 0);
  const tree = (style: Style) => spent(mine, style) / spent(UPGRADES, style);
  const trees = { strength: tree("strength"), skill: tree("skill"), will: tree("will") };
  const years = T.startAge + mine.reduce((sum, u) => sum + yearsFor(u.cost), 0);
  return {
    years,
    trees,
    build: clamp(T.startBuild + trees.strength * T.strengthBuild + trees.skill * T.skillBuild, -1, 1),
    old: share(years, T.old),
    gray: share(years, T.gray),
    beard: years >= T.beardFrom,
    tall: 1 + trees.skill * T.skillHeight,
    good: share(morals, T.morals),
    evil: share(-morals, T.morals),
  };
}

/** What people would notice first. */
export function traits(t: Transformation): Trait[] {
  const all: [Trait, boolean][] = [["evil", t.evil > 0.25], ["good", t.good > 0.25], ["old", t.years >= 50], ["strong", t.trees.strength > 0.5], ["will", t.trees.will > 0.5]];
  return all.filter(([, is]) => is).map(([name]) => name);
}

/** Mix two #rrggbb colors. */
export function mixColor(a: string, b: string, t: number): string {
  const part = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * t).toString(16).padStart(2, "0")).join("")}`;
}
