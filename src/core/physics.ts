// ─────────────────────────────────────────────────────────────────────────────
// PHYSICS — boots the Havok engine (compiled to WebAssembly) and plugs it
// into the Babylon scene. Everything solid in the world (floors, walls,
// crates, the hero) is simulated by Havok from here on.
// ─────────────────────────────────────────────────────────────────────────────

import { HavokPlugin, PhysicsRaycastResult, Vector3, type PhysicsBody, type PhysicsEngine, type Scene } from "./babylon";
import HavokPhysics from "@babylonjs/havok";
// `?url` asks Vite for the file's URL. In the single-file build it becomes an inline data URL.
import havokWasmUrl from "@babylonjs/havok/lib/esm/HavokPhysics.wasm?url";
import { TUNING } from "../config/tuning";

export async function enablePhysics(scene: Scene): Promise<HavokPlugin> {
  const havok = await HavokPhysics(havokSource());
  const plugin = new HavokPlugin(true, havok);
  scene.enablePhysics(new Vector3(0, -TUNING.world.gravity, 0), plugin);
  return plugin;
}

/**
 * Where Havok gets its .wasm file. In the single-file build it's inside the page as
 * a data URL. Pages with strict security rules (Claude artifacts) refuse to fetch
 * those, so we unpack it ourselves.
 */
function havokSource(): { wasmBinary: ArrayBuffer } | { locateFile: () => string } {
  if (!havokWasmUrl.startsWith("data:")) return { locateFile: () => havokWasmUrl };
  const text = atob(havokWasmUrl.slice(havokWasmUrl.indexOf(",") + 1));
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return { wasmBinary: bytes.buffer };
}

/**
 * Collision layers. Fighters (hero and enemies) collide with the world but not
 * with each other: a dodge can roll through an enemy, and nobody gets stuck on
 * anybody. Enemies keep apart by steering instead (enemies/enemy.ts).
 */
export const LAYER = { world: 1, fighter: 2, crate: 4 } as const;

export interface RayHit {
  point: Vector3;
  normal: Vector3;
  distance: number;
  body: PhysicsBody | undefined;
}

/** Straight-line checks against the world (floors, walls, crates), ignoring fighters. */
export class WorldRays {
  private result = new PhysicsRaycastResult();

  constructor(private readonly scene: Scene) {}

  /** @param layers what counts as solid. Default: everything but fighters. */
  cast(from: Vector3, to: Vector3, layers: number = LAYER.world | LAYER.crate): RayHit | null {
    const engine = this.scene.getPhysicsEngine() as PhysicsEngine; // Havok = physics v2 engine
    engine.raycastToRef(from, to, this.result, { collideWith: layers });
    if (!this.result.hasHit) return null;
    return {
      point: this.result.hitPointWorld.clone(),
      normal: this.result.hitNormalWorld.clone(),
      distance: Vector3.Distance(from, this.result.hitPointWorld),
      body: this.result.body,
    };
  }

  isClear(from: Vector3, to: Vector3, layers?: number): boolean {
    return this.cast(from, to, layers) === null;
  }
}
