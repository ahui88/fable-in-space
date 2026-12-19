// ─────────────────────────────────────────────────────────────────────────────
// PHYSICS — boots the Havok engine (compiled to WebAssembly) and plugs it
// into the Babylon scene. Everything solid in the world (floors, walls,
// crates, the hero) is simulated by Havok from here on.
// ─────────────────────────────────────────────────────────────────────────────

import { HavokPlugin, Vector3, type Scene } from "./babylon";
import HavokPhysics from "@babylonjs/havok";
// `?url` asks Vite for the file's URL. In the single-file build it becomes an inline data URL.
import havokWasmUrl from "@babylonjs/havok/lib/esm/HavokPhysics.wasm?url";
import { TUNING } from "../config/tuning";

export async function enablePhysics(scene: Scene): Promise<HavokPlugin> {
  const havok = await HavokPhysics({ locateFile: () => havokWasmUrl });
  const plugin = new HavokPlugin(true, havok);
  scene.enablePhysics(new Vector3(0, -TUNING.world.gravity, 0), plugin);
  return plugin;
}
