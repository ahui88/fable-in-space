// WHO WORKS HERE — the lifelike staff of the company: who plays which enemy, and their lights.
// Lights are never yellow, red or purple: those are for the eyes, which warn you.
import type { PlaceId } from "./storyData";
import type { EnemyKind } from "./combatData";
import { Color3 } from "../core/babylon";

/** One lifelike body: src/assets/real/robot-<name>.bin and its pictures. Made in scripts/office-cast/ */
export type RealLook = "sales" | "hrd" | "intern" | "gate" | "deep" | "chair" | Visitor;
/** They only come for one fight. So they are fetched when you land where they are. */
export type Visitor = "crab" | "tortoise" | "beetle" | "angler" | "toad" | "committee";
export const VISITORS: Partial<Record<PlaceId, Visitor[]>> = { overtime: ["crab", "tortoise"], casino: ["toad", "beetle", "angler", "committee"] };
/** Who you see when this enemy comes. A bounty can bring a look of its own (config/workData.ts). */
export const PLAYED_BY: Record<Exclude<EnemyKind, "dummy">, RealLook> = { rusher: "sales", drone: "hrd", shield: "gate", boss: "deep", chair: "chair" };

export interface LookData {
  /** Tubes, cable ends, and the thread in the cloth. */
  neon: Color3;
  /** How bright the thread is next to the tubes. */
  thread: number;
  /** The other light on them: the share price on a tie, a lamp. */
  screen: Color3;
  /** The studio is brighter than the desert. This evens it out. */
  bright: number;
  /** The same for clothes. */
  suit?: number;
  /** A light over the eyes while an attack is on its way: how wide and high, in meters, for normal size. */
  warning: [wide: number, high: number];
  /** Pixels of the picture for everything solid. */
  picture: 1024 | 2048;
  /** Has colors of his own, whatever paint a bounty asks for. */
  keepsColors?: boolean;
}
const [blue, ice, teal, green, warm, orange, pale] = [[0.05, 0.72, 1], [0.34, 0.72, 1], [0.05, 0.85, 0.95], [0.05, 0.95, 0.5], [1, 0.9, 0.7], [1, 0.62, 0.3], [0.9, 0.96, 0.92]].map(([r, g, b]) => new Color3(r, g, b));
export const LOOKS: Record<RealLook, LookData> = {
  sales: { neon: green, thread: 0, screen: blue, bright: 1.2, warning: [0.95, 0.42], picture: 1024 },
  hrd: { neon: teal, thread: 0, screen: blue, bright: 1.2, warning: [1.3, 0.7], picture: 1024 },
  intern: { neon: teal, thread: 0, screen: orange, bright: 1.15, warning: [1.2, 0.55], picture: 1024, keepsColors: true },
  gate: { neon: ice, thread: 0, screen: pale, bright: 1.2, warning: [1.2, 0.5], picture: 1024 },
  deep: { neon: green, thread: 1.5, screen: pale, bright: 1.45, suit: 2.3, warning: [1.8, 0.75], picture: 2048 },
  crab: { neon: ice, thread: 0.9, screen: pale, bright: 1.3, warning: [1.2, 0.5], picture: 1024, keepsColors: true },
  tortoise: { neon: ice, thread: 0.9, screen: pale, bright: 1.3, warning: [0.95, 0.42], picture: 1024, keepsColors: true },
  beetle: { neon: ice, thread: 0.9, screen: pale, bright: 1.4, warning: [0.95, 0.42], picture: 1024, keepsColors: true },
  angler: { neon: green, thread: 1.5, screen: warm, bright: 1.5, suit: 2.2, warning: [1.9, 0.75], picture: 1024, keepsColors: true },
  toad: { neon: green, thread: 1.5, screen: pale, bright: 1.25, suit: 2, warning: [1.9, 0.75], picture: 1024, keepsColors: true },
  committee: { neon: green, thread: 1.5, screen: pale, bright: 1.3, suit: 2.2, warning: [2.1, 1], picture: 1024, keepsColors: true },
  chair: { neon: warm, thread: 0.7, screen: blue, bright: 1.4, suit: 1.9, warning: [1.7, 0.6], picture: 2048 },
};
