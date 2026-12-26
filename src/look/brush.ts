// ─────────────────────────────────────────────────────────────────────────────
// BRUSH — turns the finished picture into a painting. For one planet only.
//
// The trick (a "Kuwahara filter"): around every spot, compare four patches and take the
// color of the calmest one. Edges stay sharp, everything between them becomes a flat dab
// of paint. The patches lie along the shape's outline, so dabs follow forms like brush
// strokes do. A second step gives the paint thickness and lets the canvas show through.
//
// The hero, the dog and everyone else are drawn like the rest. That's the point.
// ─────────────────────────────────────────────────────────────────────────────

import type { Camera, Scene } from "../core/babylon";
import { Effect, PostProcess } from "../core/babylonModels";

const DABS = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec2 dot1;
uniform float size;
float bright(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 at(vec2 o) { return min(texture2D(textureSampler, vUV + o * dot1).rgb, vec3(1.5)); }
void main() {
  // Which way does the outline run here?
  float l = bright(at(vec2(-1.5, 0.))), r = bright(at(vec2(1.5, 0.))), u = bright(at(vec2(0., 1.5))), d = bright(at(vec2(0., -1.5)));
  vec2 g = vec2(r - l, u - d);
  float edge = clamp(length(g) * 7.0, 0.0, 1.0);
  float a = edge > 0.02 ? atan(g.y, g.x) + 1.5708 : 0.55;
  mat2 turn = mat2(cos(a), sin(a), -sin(a), cos(a));
  vec2 stretch = mix(vec2(1.0), vec2(1.55, 0.72), edge) * size;
  vec3 best = vec3(0.0);
  float calm = 1e9;
  for (int q = 0; q < 4; q++) {
    vec2 side = vec2(q == 0 || q == 2 ? 1.0 : -1.0, q < 2 ? 1.0 : -1.0);
    vec3 m = vec3(0.0), s = vec3(0.0);
    for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) {
      vec3 c = at(turn * (vec2(float(i), float(j)) * side * stretch));
      m += c;
      s += c * c;
    }
    m /= 16.0;
    s = abs(s / 16.0 - m * m);
    float v = s.r + s.g + s.b;
    if (v < calm) { calm = v; best = m; }
  }
  gl_FragColor = vec4(best, 1.0);
}`;

const CANVAS = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec2 dot1;
uniform vec2 screen;
uniform float thick;
float bright(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
void main() {
  vec3 c = texture2D(textureSampler, vUV).rgb;
  // Paint is thick where it's light, and the light comes from the top left.
  float h1 = bright(texture2D(textureSampler, vUV + vec2(-1.2, 1.2) * dot1).rgb), h2 = bright(texture2D(textureSampler, vUV + vec2(1.2, -1.2) * dot1).rgb);
  c *= 1.0 + clamp((h1 - h2) * 0.9, -0.16, 0.2) * thick;
  vec2 p = vUV * screen;
  // Bristles: fine streaks, and the weave of the canvas under them.
  float hair = noise(vec2(dot(p, vec2(0.80, 0.60)) * 0.045, dot(p, vec2(-0.60, 0.80)) * 0.62)) - 0.5;
  float weave = sin(p.x * 1.55) * sin(p.y * 1.55);
  c *= 1.0 + (hair * 0.095 + weave * 0.022) * thick;
  float grey = bright(c);
  c = mix(vec3(grey), c, 1.16);
  gl_FragColor = vec4(c, 1.0);
}`;

export class Brush {
  private steps: PostProcess[] = [];
  private key = "";
  /** 0..1: finer strokes, for faces. */
  fine = 0;

  constructor(private readonly scene: Scene, private readonly camera: Camera) {
    Effect.ShadersStore.dabsFragmentShader = DABS;
    Effect.ShadersStore.canvasFragmentShader = CANVAS;
  }

  get isOn(): boolean {
    return this.steps.length > 0;
  }

  /** @param graphics when this changes, the picture is developed in other steps, and paint must come after them */
  set(on: boolean, graphics: string): void {
    const key = on ? graphics : "";
    if (key === this.key) return;
    this.key = key;
    for (const s of this.steps) s.dispose(this.camera);
    this.steps = [];
    if (!on) return;
    const engine = this.scene.getEngine();
    // Drawn smaller: nobody can tell under the paint, and it saves more work than the paint costs.
    const share = graphics === "light" ? 0.6 : 0.75;
    const dabs = new PostProcess("dabs", "dabs", ["dot1", "size"], null, share, this.camera, 2, engine);
    dabs.onApply = (e) => {
      e.setFloat2("dot1", 1 / dabs.width, 1 / dabs.height);
      e.setFloat("size", (dabs.height / 620) * (1 - 0.55 * this.fine));
    };
    const canvas = new PostProcess("canvas", "canvas", ["dot1", "screen", "thick"], null, share, this.camera, 2, engine);
    canvas.onApply = (e) => {
      e.setFloat2("dot1", 1 / canvas.width, 1 / canvas.height);
      const tall = engine.getRenderHeight();
      e.setFloat2("screen", (engine.getRenderWidth() / tall) * 900, 900);
      e.setFloat("thick", 1 - 0.4 * this.fine);
    };
    this.steps = [dabs, canvas];
  }
}
