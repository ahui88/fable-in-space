// QUALITY — keeps the game smooth: watches the frame rate, and takes things away when it's low.
//
// Phones have very sharp screens: drawing every pixel would be 3x the work of a desktop for
// no visible gain. So they start lower, and lose sharpness step by step. Computers first lose
// the soft shadows in corners, then all of the after-work on the picture, then sharpness.
// Only ever down, or it would keep flickering between two steps.

import type { Engine, Scene } from "./babylon";
import { TUNING } from "../config/tuning";
import type { Graphics } from "../look/film";
import type { GraphicsChoice } from "./settings";

const DESK: { graphics: Graphics; sharpness: number }[] = [
  { graphics: "full", sharpness: 1.5 }, { graphics: "medium", sharpness: 1.25 }, { graphics: "light", sharpness: 1 }, { graphics: "light", sharpness: 0.75 },
];

export class Quality {
  /** Fingers and mice each keep their own: a tap on a laptop's screen shouldn't undo what we learned. */
  private steps = { touch: 0, desk: 0 };
  private time = 0;
  private frames = 0;
  private isTouch = false;
  private slowFrames = 0;
  private choice: GraphicsChoice = "auto";

  constructor(private readonly engine: Engine, private readonly scene: Scene, private readonly changed: (g: Graphics) => void) {
    // No graphics card at all: the processor would need a second per picture.
    if (/swiftshader|llvmpipe|software|basic render/i.test(engine.getGlInfo().renderer)) this.steps.desk = DESK.length - 1;
    this.apply();
  }

  /** The player decides, or leaves it to us. */
  choose(c: GraphicsChoice): void {
    if (c === this.choice) return;
    this.choice = c;
    this.apply();
  }

  private get step(): number {
    return this.isTouch ? this.steps.touch : this.steps.desk;
  }

  get graphics(): Graphics {
    if (this.choice !== "auto") return this.choice;
    return this.isTouch ? "light" : DESK[this.step].graphics;
  }

  setTouch(on: boolean): void {
    if (on === this.isTouch) return;
    this.isTouch = on;
    this.apply();
  }

  /** Call once per frame while playing. */
  frame(seconds: number): void {
    const q = TUNING.touch.quality;
    // One long frame: back from another app. Several in a row: a very slow computer.
    this.slowFrames = seconds > 0.5 ? this.slowFrames + 1 : 0;
    if (this.choice !== "auto") return;
    if (seconds > 0.5 && this.slowFrames < 3) return;
    this.time += seconds;
    this.frames++;
    if (this.time < q.checkSeconds) return;
    const fps = this.frames / this.time;
    this.time = this.frames = 0;
    if (fps < q.minFps && this.step < (this.isTouch ? q.sharpness : DESK).length - 1) {
      this.steps[this.isTouch ? "touch" : "desk"]++;
      this.apply();
    }
  }

  private apply(): void {
    const { sharpness } = TUNING.touch.quality;
    const chosen = this.choice === "auto" ? null : this.choice === "full" ? 1.5 : 0.85;
    const most = chosen ?? (this.isTouch ? sharpness[this.step] : DESK[this.step].sharpness);
    this.engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, most));
    // Last resort: no glow around the lights.
    const isLast = chosen === null && this.step === (this.isTouch ? sharpness : DESK).length - 1;
    for (const layer of this.scene.effectLayers ?? []) layer.isEnabled = !isLast && this.choice !== "light";
    this.changed(this.graphics);
  }
}
