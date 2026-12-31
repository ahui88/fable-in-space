// The lights on the lifelike robots. Not yellow, red or purple: those are for the eyes, which warn you.
import { Color3 } from "../core/babylon";

export type RealRobotKind = "rusher" | "drone" | "shield" | "boss";
export interface RobotLight {
  /** Tubes, cable ends, and the thread in the cloth. */
  neon: Color3;
  /** How bright the thread is next to the tubes. */
  thread: number;
  /** Small things that are hot: a falling share price. */
  hot: Color3;
  /** Over the cloth's own color. */
  dye?: Color3;
}
export const ROBOT_LIGHT: Record<RealRobotKind | "chair", RobotLight> = {
  rusher: { neon: new Color3(0.05, 0.72, 1), thread: 0.9, hot: new Color3(1, 0.16, 0.36) },
  drone: { neon: new Color3(0.05, 0.85, 0.95), thread: 1, hot: new Color3(1, 0.16, 0.36) },
  shield: { neon: new Color3(0.34, 0.72, 1), thread: 0.9, hot: new Color3(1, 0.16, 0.36) },
  boss: { neon: new Color3(0.05, 0.95, 0.5), thread: 1.5, hot: new Color3(1, 0.2, 0.08) },
  chair: { neon: new Color3(0.95, 0.88, 0.72), thread: 0.6, hot: new Color3(1, 0.2, 0.08), dye: new Color3(1.5, 0.72, 0.62) },
};
