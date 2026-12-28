// REAL CAST — who has a lifelike body. The people come from the Microsoft Rocketbox library (MIT); scripts/real-people/cast.py says who plays whom.
import type { Move } from "../people/crowd";

export const REAL_WOMEN = new Set(["dot", "doc", "nessa", "tilly", "nan", "lou", "odette", "flo", "wren", "ottoline", "ida", "walker2", "walker4", "patron3", "shopper1"]);
export const REAL_MEN = new Set(["hero", "pip", "gus", "marl", "bo", "vesper", "ferris", "moss", "barnaby", "hollis", "bertram", "walker1", "walker3", "walker5", "patron1", "patron2", "patient1", "patient2", "shopper2"]);
export const isReal = (id: string): boolean => REAL_MEN.has(id) || REAL_WOMEN.has(id);

/** What the recorded movement is called for each thing people do. Several: one is picked each time. */
export const REAL_MOVES: Partial<Record<Move, { m: string[]; f?: string[] }>> = {
  Stand: { m: ["idle_neutral_01", "idle_neutral_02", "idle_neutral_05", "idle_waiting_01", "idle_look_around_01", "gestic_listen_neutral_01"], f: ["idle_neutral_01", "idle_neutral_02", "idle_waiting_01", "idle_look_around_01", "gestic_listen_neutral_01"] },
  FoldArms: { m: ["gestic_listen_neutral_02", "gestic_thoughtful_01", "idle_waiting_01"], f: ["gestic_listen_neutral_02", "idle_waiting_01", "idle_touch_hair_01"] },
  Talk: { m: ["gestic_talk_neutral_01", "gestic_talk_neutral_02", "gestic_talk_relaxed_01", "gestic_talk_excited_01"], f: ["gestic_talk_neutral_01", "gestic_talk_neutral_02", "gestic_talk_relaxed_01"] },
  Phone: { m: ["cell_phone_textmessage"], f: ["cell_phone_textmessage"] },
  Nod: { m: ["gestic_listen_accept_01"] },
  ShakeHead: { m: ["gestic_listen_deny_01", "gestic_shrug_01"] },
  Dance: { m: ["dancing_silly"] },
  Sit: { m: ["sit_chair_idle_neutral_01", "sit_chair_idle_look_around"] },
  Walk: { m: ["walk_neutral"], f: ["walk_neutral"] },
};
