// THE PARKED SHIP — what the Second Notice looks like from outside. Every planet has a landing pad for it.

import landingUrl from "../assets/models/landing.bin?url";
import { Color3, StandardMaterial, type Mesh, type Scene } from "../core/babylon";
import { ShipModel, unpackMeshes } from "../look/shipModel";
import { surface } from "../look/surface";
import { realLook } from "../real/look";
import type { LevelKit } from "./levelKit";

let landing: { name: string; mesh: Mesh }[] = [];
/** Legs, ramp and pad as they really are: scripts/build-landing.py. */
export async function loadLanding(scene: Scene): Promise<void> {
  const parts = await unpackMeshes(scene, landingUrl, "landing");
  const solid = surface("landing", scene, { scale: 0.8 });
  for (const { name, mesh } of parts) {
    const lamp = name.split("lamp_")[1];
    if (lamp) {
      const m = new StandardMaterial(`landing lamp ${lamp}`, scene);
      m.disableLighting = true;
      m.emissiveColor = Color3.FromHexString(`#${lamp}`);
      mesh.material = m;
    } else {
      mesh.material = solid;
      mesh.receiveShadows = true;
    }
    mesh.metadata = { dark: !lamp };
  }
  landing = parts;
}

/**
 * The Second Notice on a landing pad. Its door is on the north side.
 * @param z where it stands
 * @param real what the lifelike look brings: everything, no pad because the place has its own, or nothing (a painted planet stays painted)
 */
export function parkedShip(kit: LevelKit, z: number, pad = "#8a7f78", inner = "#777078", real: "all" | "no pad" | "nothing" = "all"): void {
  if (real !== "nothing" && landing.length > 0) {
    const meshes = landing.filter((p) => real === "all" || !p.name.startsWith("pad")).map((p) => {
      const m = p.mesh.clone(`landing ${p.name}`) as Mesh;
      m.setEnabled(true);
      m.metadata = p.mesh.metadata;
      kit.guest({ root: m, meshes: [m] }, [0, 0, z]);
      m.freezeWorldMatrix();
      return m;
    });
    const choose = (on: boolean) => {
      for (const m of meshes) m.isVisible = on;
      kit.show("landing today", !on);
    };
    realLook.listeners.push(choose);
    kit.onFinish(() => choose(realLook.on));
  }
  kit.only("landing today", () => simpleLanding(kit, z, pad, inner));
  kit.at(0, 0, z, 0, () => {
    kit.guest(ShipModel.copy(kit.scene, "parked ship"), [0, 2.95, 0]);
    kit.solid([6.4, 4.2, 12.1], [0, 2.1, 1.2]);
  });
}

function simpleLanding(kit: LevelKit, z: number, pad: string, inner: string): void {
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
    kit.box([2, 0.1, 3], [0, 0.75, 3.4 + 2.2], dark, [0.32, 0, 0]);
  });
}
