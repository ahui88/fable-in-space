// QUALITY — keeps the game smooth on phones by drawing fewer pixels when it has to.
//
// Phones have very sharp screens: drawing every pixel would be 3x the work of a desktop for
// no visible gain. So we start lower, watch the frame rate, and step down (never up, or it
// would keep flickering between two sharpnesses).

import type { Engine, Scene } from "./babylon";
import { TUNING } from "../config/tuning";

export class Quality {
  private step = 0;
  private time = 0;
  private frames = 0;

  constructor(private readonly engine: Engine, private readonly scene: Scene) {
    this.apply();
  }

  /** Call once per frame while playing. */
  frame(seconds: number): void {
    const q = TUNING.touch.quality;
    if (seconds > 0.5) return; // back from another app
    this.time += seconds;
    this.frames++;
    if (this.time < q.checkSeconds) return;
    const fps = this.frames / this.time;
    this.time = this.frames = 0;
    if (fps < q.minFps && this.step < q.sharpness.length - 1) {
      this.step++;
      this.apply();
    }
  }

  private apply(): void {
    const { sharpness } = TUNING.touch.quality;
    this.engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, sharpness[this.step]));
    // Last resort: no glow around the lights.
    if (this.step === sharpness.length - 1) for (const layer of this.scene.effectLayers ?? []) layer.isEnabled = false;
  }
}
