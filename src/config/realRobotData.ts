// The lights on the lifelike robots. Not yellow, red or purple: those are for the eyes, which warn you.
import { Color3 } from "../core/babylon";

export type RealRobotKind = "rusher" | "drone" | "shield" | "boss";
export interface RobotLight {
  /** Tubes, cable ends, and the thread in the cloth. */
  neon: Color3;
  /** How bright the thread is next to the tubes. */
  thread: number;
  /** The other light on them: the share price on a tie. */
  screen: Color3;
  /** Clothes of his own: which picture. */
  suit?: string;
}
export const ROBOT_LIGHT: Record<RealRobotKind | "chair", RobotLight> = {
  rusher: { neon: new Color3(0.05, 0.72, 1), thread: 0.9, screen: new Color3(0.4, 0.8, 1) },
  drone: { neon: new Color3(0.05, 0.85, 0.95), thread: 1, screen: new Color3(0.4, 0.8, 1) },
  shield: { neon: new Color3(0.34, 0.72, 1), thread: 0.9, screen: new Color3(0.4, 0.8, 1) },
  boss: { neon: new Color3(0.05, 0.95, 0.5), thread: 1.5, screen: new Color3(0.9, 0.96, 0.92) },
  chair: { neon: new Color3(0.95, 0.88, 0.72), thread: 0.6, screen: new Color3(0.9, 0.96, 0.92), suit: "chair" },
};

/** A light over the eyes while an attack is on its way: how wide and high, in meters, for a robot of normal size. */
export const WARNING: Record<RealRobotKind, [wide: number, high: number]> = {
  rusher: [0.95, 0.42],
  drone: [1.3, 0.7],
  shield: [0.95, 0.42],
  boss: [1.7, 0.72],
};
