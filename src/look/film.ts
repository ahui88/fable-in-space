// ─────────────────────────────────────────────────────────────────────────────
// FILM — how the finished picture is developed: brightness, contrast, color, grain.
//
// Two ways. "Full" draws the world in high range first and develops it afterwards, with soft
// shadows in corners, bloom and smooth edges. "Light" develops every surface while drawing
// it: fewer steps, for phones and older computers.
// ─────────────────────────────────────────────────────────────────────────────

import type { View } from "../config/viewData";
import { GlowLayer, type Camera, type Scene } from "../core/babylon";
import { ColorCurves, DefaultRenderingPipeline, ImageProcessingConfiguration, SSAO2RenderingPipeline } from "../core/babylonModels";
import { film } from "./skies";
import { setRelief } from "./surface";

export type Graphics = "full" | "medium" | "light";

export class Film {
  private pipeline: DefaultRenderingPipeline | null = null;
  private corners: SSAO2RenderingPipeline | null = null;
  private curves = new ColorCurves();
  private mode: Graphics | null = null;
  private view: View | null = null;

  constructor(private readonly scene: Scene, private readonly camera: Camera) {
    const ip = scene.imageProcessingConfiguration;
    ip.toneMappingEnabled = true;
    ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    ip.colorCurves = this.curves;
    ip.colorCurvesEnabled = true;
  }

  /** How far lamps glow. A night full of lamps wants more. */
  private halo = 1;
  setHalo(times = 1): void {
    this.halo = times;
    this.again();
  }

  get graphics(): Graphics {
    return this.mode ?? "light";
  }

  setGraphics(mode: Graphics): void {
    if (mode === this.mode) return;
    this.mode = film.mode = mode;
    const { scene, camera } = this;
    this.pipeline?.dispose();
    this.corners?.dispose();
    this.pipeline = this.corners = null;
    if (mode !== "light") {
      if (mode === "full" && SSAO2RenderingPipeline.IsSupported) {
        const c = (this.corners = new SSAO2RenderingPipeline("corners", scene, { ssaoRatio: 0.5, blurRatio: 1 }, [camera]));
        c.radius = 1.1;
        c.totalStrength = 1.05;
        c.samples = 12;
        c.maxZ = 60;
        c.minZAspect = 0.4;
        c.textureSamples = 4;
      }
      const p = (this.pipeline = new DefaultRenderingPipeline("film", true, scene, [camera]));
      p.samples = 4;
      p.fxaaEnabled = mode === "full";
      p.bloomEnabled = mode === "full";
      p.bloomThreshold = 1;
      p.bloomKernel = 80;
      p.bloomScale = 0.4;
      p.imageProcessing.vignetteEnabled = true;
    }
    film.later = this.pipeline !== null;
    // Bloom already makes lamps shine. Both at full strength would wash out their colors.
    for (const l of scene.effectLayers ?? []) if (l instanceof GlowLayer) l.intensity = mode === "full" ? 0.32 : 0.5;
    setRelief(mode !== "light");
    if (this.view) this.see(this.view);
  }

  /** How the hero sees the world just now. */
  get seen(): View | null {
    return this.view;
  }

  again(): void {
    if (this.view) this.see(this.view);
  }

  see(v: View): void {
    this.view = v;
    const ip = this.scene.imageProcessingConfiguration;
    ip.exposure = film.exposure = v.exposure;
    ip.contrast = film.contrast = v.contrast;
    this.curves.globalSaturation = v.saturation;
    [this.curves.shadowsHue, this.curves.shadowsDensity] = [195, v.cool];
    [this.curves.highlightsHue, this.curves.highlightsDensity] = [38, v.cool * 0.5];
    const p = this.pipeline;
    ip.vignetteEnabled = false;
    if (!p) return;
    ip.vignetteEnabled = v.vignette > 0;
    ip.vignetteWeight = v.vignette;
    p.bloomWeight = v.bloom * this.halo;
    p.grainEnabled = v.grain > 0.5;
    if (p.grainEnabled) {
      p.grain.intensity = v.grain;
      p.grain.animated = true;
    }
  }
}
