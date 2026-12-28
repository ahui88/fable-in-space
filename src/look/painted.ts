// ─────────────────────────────────────────────────────────────────────────────
// PAINTED — a picture the game paints itself: signs, clothes, screens, labels.
//
// Use this instead of Babylon's DynamicTexture. The difference is where the
// original lives. When the graphics card resets (a laptop waking up, a driver
// update, a phone short of memory), the browser wipes every ordinary canvas, and
// Babylon then copies the blank ones back: black signs, black clothes.
//
// What survives is an "offscreen" canvas that is asked to stay in ordinary memory
// ("willReadFrequently"). An ordinary canvas with that same wish does not; we tried.
// scripts/reset-test.py crashes the browser's graphics for real to check this.
// ─────────────────────────────────────────────────────────────────────────────

import { DynamicTexture, type Scene } from "../core/babylon";

export class PaintedTexture extends DynamicTexture {
  constructor(name: string, size: number | { width: number; height: number }, scene: Scene, mipMaps: boolean) {
    super(name, canvas(typeof size === "number" ? { width: size, height: size } : size), scene, mipMaps);
  }
}

function canvas({ width, height }: { width: number; height: number }): HTMLCanvasElement {
  // Browsers from before 2023 don't have these. There, a reset still turns paintings black.
  if (typeof OffscreenCanvas === "undefined") return Object.assign(document.createElement("canvas"), { width, height });
  const c = new OffscreenCanvas(width, height);
  c.getContext("2d", { willReadFrequently: true }); // the first ask decides: Babylon asks again and gets this same one
  return c as unknown as HTMLCanvasElement; // Babylon only draws on it and copies it, which both kinds can do
}
