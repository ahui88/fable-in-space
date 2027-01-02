// REAL CAST — who has a lifelike body. The people come from the Microsoft Rocketbox library (MIT); scripts/real-people/cast.py says who plays whom.
import type { Move } from "../people/crowd";

export const REAL_WOMEN = new Set(["dot", "doc", "nessa", "tilly", "nan", "lou", "odette", "flo", "wren", "ottoline", "ida", "walker2", "walker4", "patron3", "shopper1", "clerk2"]);
export const REAL_MEN = new Set(["hero", "pip", "gus", "marl", "bo", "vesper", "ferris", "moss", "barnaby", "hollis", "bertram", "walker1", "walker3", "walker5", "patron1", "patron2", "patient1", "patient2", "shopper2", "sleeper1", "sleeper2", "clerk1", "clerk3"]);
/** Guests of the Golden Exit. Nobody there has a name either, so they borrow the bodies of passers-by from other planets. */
const BORROWED: Record<string, string> = { guest1: "walker5", guest2: "walker2", guest3: "patron1", guest4: "walker4", guest5: "shopper2", guest6: "patron3" };
export const bodyOf = (id: string): string => BORROWED[id] ?? id;
export const isReal = (id: string): boolean => REAL_MEN.has(id) || REAL_WOMEN.has(id);

/** From this second to that one, back and forth, at this speed. */
type Hold = [from: number, to: number, speed: number];
/** What the recorded movement is called for each thing people do. Several: one is picked each time. `hold`: only this part of it. */
export const REAL_MOVES: Partial<Record<Move, { m: string[]; f?: string[]; hold?: Hold; holdF?: Hold }>> = {
  Stand: { m: ["idle_neutral_01", "idle_neutral_02", "idle_neutral_05", "idle_waiting_01", "idle_look_around_01", "gestic_listen_neutral_01"], f: ["idle_neutral_01", "idle_neutral_02", "idle_waiting_01", "idle_look_around_01", "gestic_listen_neutral_01"] },
  FoldArms: { m: ["gestic_listen_neutral_02", "gestic_thoughtful_01", "idle_waiting_01"], f: ["gestic_listen_neutral_02", "idle_waiting_01", "idle_touch_hair_01"] },
  Talk: { m: ["gestic_talk_neutral_01", "gestic_talk_neutral_02", "gestic_talk_relaxed_01", "gestic_talk_excited_01"], f: ["gestic_talk_neutral_01", "gestic_talk_neutral_02", "gestic_talk_relaxed_01"] },
  Phone: { m: ["cell_phone_textmessage"], f: ["cell_phone_textmessage"] },
  Nod: { m: ["gestic_listen_accept_01"] },
  ShakeHead: { m: ["gestic_listen_deny_01", "gestic_shrug_01"] },
  Dance: { m: ["dancing_silly"] },
  Sit: { m: ["sit_chair_idle_neutral_01", "sit_chair_idle_look_around"] },
  Walk: { m: ["walk_neutral"], f: ["walk_neutral"] },
  Run: { m: ["run_fast_01"], f: ["run_fast_01"] },
  Cower: { m: ["crouch_idle", "crouch_gestic"], f: ["crouch_idle"] },
  Cheer: { m: ["cheer_01", "cheer_02"], f: ["cheer_01", "cheer_02"] },
  Clap: { m: ["claphands_01"], f: ["claphands_01"] },
  Film: { m: ["take_picture"], f: ["take_picture"], hold: [2.6, 3.9, 1] },
  Nervous: { m: ["idle_nervous_01"], f: ["idle_nervous_01"] },
  Peek: { m: ["listen_door"], hold: [1.6, 4.6, 1] },
  HandsUp: { m: ["cheer_02"], f: ["cheer_02"], hold: [2.72, 2.88, 0.1], holdF: [5.94, 6.08, 0.1] }, // one moment of a cheer, held: arms up
};
