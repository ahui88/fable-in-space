// THE PARKED SHIP — what the Second Notice looks like from outside. Every planet has a landing pad for it.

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
    const hull = "#d8d2c4", stripe = "#e07b39", dark = "#4a4f5c";
    kit.box([4.4, 2.4, 7.5], [0, 2.7, -0.5], hull);
    kit.box([4.7, 0.5, 7], [0, 2.1, -0.5], stripe);
    kit.box([3.4, 0.5, 6.4], [0, 4.05, -0.8], dark);
    kit.box([3, 1.7, 2.6], [0, 2.75, 4.1], hull);
    kit.box([2.6, 0.9, 1.3], [0, 2.4, 5.5], hull);
    kit.box([2.5, 0.75, 0.9], [0, 3.35, 5.05], "#27506a", [0.5, 0, 0]);
    for (const s of [-1, 1]) {
      kit.tube([1.7, 4.4, 1.5], [s * 3.1, 2.8, -2.2], dark, [Math.PI / 2, 0, 0]);
      kit.tube([1.5, 0.5, 1.9], [s * 3.1, 2.8, -4.6], "#2b2d36", [Math.PI / 2, 0, 0]);
      kit.light([0.9, 0.9, 0.1], [s * 3.1, 2.8, -4.86], "#6fd8ff");
      kit.box([1.4, 0.25, 2.4], [s * 2.6, 3.2, -1.6], stripe);
      for (const leg of [-3.3, 3]) {
        kit.box([0.3, 1.7, 0.3], [s * 1.7, 0.95, leg], dark, [0, 0, s * 0.2]);
        kit.tube([1, 0.16, 0.8], [s * 1.85, 0.2, leg], "#2b2d36");
      }
    }
    // Patches. A lot of patches.
    kit.box([1.1, 0.8, 0.05], [1.2, 3.1, 3.28], "#b9a98a", [0, 0, 0.12]);
    kit.box([0.06, 0.9, 1.3], [2.22, 3.1, -0.4], "#b9a98a", [0.1, 0, 0]);
    kit.box([0.06, 0.6, 0.8], [2.23, 2.9, 1.6], "#8fa0a8");
    kit.box([2, 0.1, 3], [0, 0.75, 3.4 + 2.2], dark, [0.32, 0, 0]);
    kit.solid([6.4, 4.2, 12.1], [0, 2.1, 1.2]);
  });
  kit.at(0, 0, z, 0, () => kit.sign("SECOND NOTICE", 2.9, 0.42, [-2.27, 2.95, -0.3], { ink: "#7a2f1c", paper: "#d8d2c4" }, [0, Math.PI / 2, 0]));
}
