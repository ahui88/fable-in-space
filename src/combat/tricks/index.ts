// Who fights with which trick.
import { TRICK_OF, type TrickId } from "../../config/trickData";
import type { RealLook } from "../../config/realRobotData";
import type { Enemy } from "../../enemies/enemy";
import { Committee } from "./committee";
import { Employee } from "./employee";
import { Gary } from "./gary";
import { Kevins } from "./kevins";
import { Tiny } from "./tiny";
import { Toad } from "./toad";
import type { Trick, TrickWorld } from "./trick";

const MAKE: Record<TrickId, new (w: TrickWorld, ones: Enemy[]) => Trick> = { kevins: Kevins, gary: Gary, tiny: Tiny, employee: Employee, toad: Toad, committee: Committee };

/** The trick for this fight, if whoever came in this body has one. */
export function trickFor(look: RealLook | undefined, w: TrickWorld, ones: Enemy[]): Trick | null {
  const id = look && TRICK_OF[look];
  return id && ones.length > 0 ? new MAKE[id](w, ones) : null;
}
