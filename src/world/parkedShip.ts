// THE PARKED SHIP — what the Second Notice looks like from outside. Every planet has a landing pad for it.

import { ShipModel } from "../look/shipModel";
import type { LevelKit } from "./levelKit";

/** The Second Notice on a landing pad. Its door is on the north side. @param z where it stands */
export function parkedShip(kit: LevelKit, z: number, pad = "#8a7f78", inner = "#777078"): void {
  kit.tube([15, 0.12, 15], [0, 0.03, z + 1], pad, undefined, 8);
  kit.tube([11, 0.14, 11], [0, 0.035, z + 1], inner, undefined, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    kit.light([0.35, 0.18, 0.35], [Math.cos(a) * 6.7, 0.14, z + 1 + Math.sin(a) * 6.7], "#ffcf6a");
  }
  kit.at(0, 0, z, 0, () => {
    const dark = "#4a4f5c";
    for (const s of [-1, 1]) for (const leg of [-3.3, 3]) {
      kit.box([0.3, 1.7, 0.3], [s * 1.5, 0.95, leg], dark, [0, 0, s * 0.2]);
      kit.tube([1, 0.16, 0.8], [s * 1.65, 0.2, leg], "#2b2d36");
    }
    // The hatch at the end of the ramp
    kit.box([2.1, 1.5, 1.5], [0, 1.75, 3.6], "#d9692b");
    kit.box([1.6, 1.15, 0.12], [0, 1.72, 4.36], dark);
    kit.light([0.5, 0.08, 0.05], [0, 2.38, 4.4], "#ffcf6a");
    kit.guest(ShipModel.copy(kit.scene, "parked ship"), [0, 2.95, 0]);
    kit.box([2, 0.1, 3], [0, 0.75, 3.4 + 2.2], dark, [0.32, 0, 0]);
    kit.solid([6.4, 4.2, 12.1], [0, 2.1, 1.2]);
  });
}
