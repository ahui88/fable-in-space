// ─────────────────────────────────────────────────────────────────────────────
// DAY — the sun goes around. Light, haze, sky and lamps follow the clock.
//
// The day is a list of moments. Between two of them everything is a blend. The sun warms the
// ground and the ground throws light back up: that's the sky light's lower half. Haze lies
// low, and glows where you look toward the sun.
// ─────────────────────────────────────────────────────────────────────────────

import { Color3, Matrix, PointLight, Vector3, type Camera, type DirectionalLight, type HemisphericLight, type Scene, type ShadowGenerator } from "../core/babylon";
import "@babylonjs/core/Rendering/depthRendererSceneComponent";
import { Effect, PostProcess } from "../core/babylonModels";
import { OPEN_HOUSES, toTown } from "../config/townData";
import { VIEWS } from "../config/viewData";
import type { Film } from "../look/film";
import { film as shared, surroundings, type SkyLook } from "../look/skies";
import type { Lighting } from "../world/place";
import { realLook } from "./look";
import { setPeopleDetail } from "./skin";

type RGB = [number, number, number];
interface Moment {
  at: number;
  /** Strength and color of the sun (or, at night, of the big striped neighbor in the sky). */
  sun: number;
  sunColor: RGB;
  /** From above, and thrown back by the ground. */
  sky: number;
  skyColor: RGB;
  ground: RGB;
  haze: RGB;
  /** Toward the sun. */
  glare: RGB;
  thick: number;
  exposure: number;
  saturation: number;
  top: string;
  middle: string;
  horizon: string;
  glow: string;
  cloud: string;
  shade: string;
  stars: number;
}
const NIGHT = { sun: 1.15, sunColor: [0.5, 0.64, 1] as RGB, sky: 0.46, skyColor: [0.3, 0.4, 0.75] as RGB, ground: [0.1, 0.09, 0.13] as RGB, haze: [0.035, 0.045, 0.085] as RGB, glare: [0.05, 0.07, 0.14] as RGB, thick: 0.006, exposure: 1.25, saturation: -14, top: "#060a1c", middle: "#0f1a38", horizon: "#24304e", glow: "#1a2440", cloud: "#2c3856", shade: "#141b30", stars: 1 };
const MOMENTS: Moment[] = [
  { at: 0, ...NIGHT },
  { at: 4.6, ...NIGHT },
  { at: 5.6, sun: 0, sunColor: [1, 0.5, 0.3], sky: 0.84, skyColor: [0.5, 0.52, 0.85], ground: [0.2, 0.15, 0.17], haze: [0.2, 0.17, 0.24], glare: [0.7, 0.36, 0.24], thick: 0.012, exposure: 1.2, saturation: -6, top: "#1a2f5c", middle: "#5a5f8c", horizon: "#e0a08a", glow: "#ff8a5a", cloud: "#e8a898", shade: "#4a4a70", stars: 0.45 },
  { at: 6.8, sun: 3.6, sunColor: [1, 0.62, 0.36], sky: 0.92, skyColor: [0.55, 0.64, 0.95], ground: [0.5, 0.27, 0.18], haze: [0.5, 0.34, 0.3], glare: [2.0, 1.05, 0.55], thick: 0.013, exposure: 1.06, saturation: -4, top: "#2f6296", middle: "#8a9fb6", horizon: "#f6c49a", glow: "#ffa060", cloud: "#ffdcc0", shade: "#a07f8c", stars: 0.05 },
  { at: 9.5, sun: 7, sunColor: [1, 0.88, 0.72], sky: 1.10, skyColor: [0.62, 0.74, 1], ground: [0.6, 0.35, 0.22], haze: [0.56, 0.45, 0.38], glare: [1.2, 0.92, 0.68], thick: 0.006, exposure: 0.88, saturation: -11, top: "#2a68a8", middle: "#6fa6c6", horizon: "#e8d2b4", glow: "#ffd9a8", cloud: "#fff6ea", shade: "#b3a5a8", stars: 0 },
  { at: 13, sun: 8, sunColor: [1, 0.94, 0.84], sky: 1.21, skyColor: [0.64, 0.76, 1], ground: [0.66, 0.4, 0.26], haze: [0.62, 0.52, 0.44], glare: [0.9, 0.78, 0.62], thick: 0.0045, exposure: 0.78, saturation: -13, top: "#2364a8", middle: "#66a4cc", horizon: "#e6d6bc", glow: "#ffe6c0", cloud: "#ffffff", shade: "#b8adb0", stars: 0 },
  { at: 16.4, sun: 6.8, sunColor: [1, 0.85, 0.68], sky: 0.97, skyColor: [0.66, 0.74, 0.9], ground: [0.62, 0.34, 0.2], haze: [0.62, 0.42, 0.33], glare: [1.6, 1, 0.6], thick: 0.0085, exposure: 0.95, saturation: -8, top: "#1f5f92", middle: "#5f9fb4", horizon: "#f3cfa2", glow: "#ffb070", cloud: "#fff0dc", shade: "#b98a86", stars: 0 },
  { at: 18.1, sun: 6, sunColor: [1, 0.56, 0.28], sky: 0.88, skyColor: [0.56, 0.6, 0.92], ground: [0.56, 0.28, 0.17], haze: [0.56, 0.32, 0.27], glare: [2.5, 1.15, 0.48], thick: 0.0115, exposure: 1.03, saturation: -3, top: "#2c4a80", middle: "#8a86a0", horizon: "#ffb27a", glow: "#ff7a3a", cloud: "#ffc49a", shade: "#8a5a72", stars: 0.04 },
  { at: 19.2, sun: 0, sunColor: [1, 0.4, 0.2], sky: 0.88, skyColor: [0.52, 0.5, 0.86], ground: [0.26, 0.16, 0.17], haze: [0.26, 0.18, 0.24], glare: [1.1, 0.42, 0.26], thick: 0.012, exposure: 1.18, saturation: -2, top: "#1c2a58", middle: "#5a4a7a", horizon: "#d98468", glow: "#ff6a3a", cloud: "#c08088", shade: "#3e3a60", stars: 0.35 },
  { at: 20.6, ...NIGHT },
  { at: 24, ...NIGHT },
];
/** Sunrise and sunset. */
const [RISE, SET] = [5.6, 19.2];
/** The striped neighbor hangs here, and lights the night. */
const NEIGHBOR = new Vector3(-0.55, 0.5, 0.67).normalize();
/** Under the hoods of the street lamps. */
const LAMPS: RGB[] = [];
for (const z of [-21, -8, 14]) for (const s of [-1, 1]) LAMPS.push([s * 5.45, 3.75, z]);
for (const [x, z] of [[-16.5, 26], [16.5, 34.5], [-16.8, 31]]) LAMPS.push([x - Math.sign(x) * 0.95, 3.75, z]);

/** Those on porches hang low: people stand right under them. */
const STREET = LAMPS.length;
for (const h of OPEN_HOUSES) for (const [x, y, z] of h.porchLamps) {
  const [a, b] = toTown(h, [x, z]);
  LAMPS.push([a, y, b]);
}

Effect.ShadersStore.hazeFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler, depthSampler; uniform mat4 inv; uniform vec3 eye, sun, hazeA, hazeB; uniform vec4 k; uniform vec2 far;
 void main(){ vec4 c=texture2D(textureSampler,vUV); float d=texture2D(depthSampler,vUV).r; vec4 q=inv*vec4(vUV*2.0-1.0,1.0,1.0); vec3 r=normalize(q.xyz/q.w-eye);
 vec4 f0=inv*vec4(0.0,0.0,1.0,1.0); vec3 fw=normalize(f0.xyz/f0.w-eye); bool sky=d>0.999||d<=0.0; float L=sky?260.0:max(0.0,d*(far.y+far.x)-far.x)/max(dot(r,fw),0.2);
 float h=k.y; float a=k.x*exp(-max(eye.y,0.0)*h); float t=r.y*h; float od=abs(t)<1e-4?a*L:a*(1.0-exp(-L*t))/t; float g=1.0-exp(-clamp(od,0.0,8.0)); if(sky) g*=0.8*smoothstep(0.35,-0.02,r.y);
 float s=max(dot(r,sun),0.0); vec3 hz=mix(hazeA,hazeB,pow(s,6.0)*0.75)+hazeB*pow(s,40.0)*0.9*k.z; gl_FragColor=vec4(mix(c.rgb,hz,clamp(g,0.0,0.96)),c.a);}`;

const hex = (s: string): RGB => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255) as RGB;
const toHex = (c: RGB): string => `#${c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, "0")).join("")}`;

/** The shadow's edges come from its depth. Beside that, Babylon keeps a picture nobody looks at: one number per pixel is enough there, not four (96 MB less). */
function slim(shadows: ShadowGenerator): void {
  const s = shadows as unknown as { _useRedTextureType: boolean };
  if (s._useRedTextureType) return;
  s._useRedTextureType = true;
  shadows.recreateShadowMap();
}

export class Day {
  /** Hours, 0..24. */
  hour = 16.4;
  /** Game hours per real second. A whole day takes sixteen minutes. */
  pace = 24 / (16 * 60);
  /** 0..1: how much the street lamps are needed. */
  dark = 0;
  private haze: PostProcess | null = null;
  private isHazy = false;
  private lamps: PointLight[] = [];
  private isOn = false;
  private detail: Film["graphics"] | null = null;
  private untilSky = 0;
  private now!: Moment;
  private readonly before: { sky: SkyLook; sun: Vector3; planets: Vector3 };
  private readonly toSun = new Vector3(0, 1, 0);

  /**
   * @param sky what the town's sky looks like: changed as the day goes by
   * @param suns every direction the sky and the planets are lit from
   */
  constructor(private readonly scene: Scene, private readonly camera: Camera, private readonly lighting: Lighting, private readonly film: Film, private readonly sky: SkyLook, private readonly skySun: Vector3, private readonly planetSun: Vector3) {
    this.before = { sky: { ...sky }, sun: skySun.clone(), planets: planetSun.clone() };
    for (let i = 0; i < 2; i++) {
      const l = new PointLight(`street lamp ${i}`, new Vector3(0, -50, 0), scene);
      l.diffuse = new Color3(1, 0.7, 0.4);
      l.specular = l.diffuse;
      l.range = 13;
      l.intensity = 0;
      l.renderPriority = 9; // before lights that nobody sees from here
      this.lamps.push(l);
    }
    this.now = this.at(this.hour);
  }

  /** @param isHere in the town, outside */
  update(dt: number, isHere: boolean, hero: Vector3): void {
    const on = isHere && realLook.on;
    this.hour = (this.hour + dt * this.pace) % 24;
    if (on !== this.isOn) this.turn(on);
    if (!on) return;
    if (this.detail !== this.film.graphics) this.setDetail();
    this.now = this.at(this.hour);
    this.light(hero);
    this.untilSky -= dt;
    if (this.untilSky <= 0) {
      this.untilSky = 0.4;
      this.paintSky();
    }
  }
  /** Something else changed the light: do it all again. */
  refresh(): void {
    this.untilSky = 0;
  }

  private at(hour: number): Moment {
    let i = 0;
    while (i < MOMENTS.length - 2 && hour >= MOMENTS[i + 1].at) i++;
    const [a, b] = [MOMENTS[i], MOMENTS[i + 1]];
    const t = (hour - a.at) / (b.at - a.at);
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(a) as (keyof Moment)[]) {
      const [x, y] = [a[key], b[key]];
      if (typeof x === "number") out[key] = x + ((y as number) - x) * t;
      else if (typeof x === "string") out[key] = toHex(hex(x).map((v, k) => v + (hex(y as string)[k] - v) * t) as RGB);
      else out[key] = x.map((v, k) => v + ((y as RGB)[k] - v) * t);
    }
    return out as unknown as Moment;
  }

  private get isNight(): boolean {
    return this.hour < RISE || this.hour > SET;
  }

  private light(hero: Vector3): void {
    const { scene, now } = this;
    const [sun, sky] = [scene.getLightByName("sun") as DirectionalLight, scene.getLightByName("skyLight") as HemisphericLight];
    const way = ((this.hour - RISE) / (SET - RISE)) * Math.PI;
    if (this.isNight) this.toSun.copyFrom(NEIGHBOR);
    else this.toSun.set(Math.cos(way) * 0.66, Math.sin(way) * 0.92 + 0.05, -Math.cos(way) * 0.75).normalize(); // it sets at the end of the street
    // A shadow that creeps along shimmers. A tenth of a degree at a time doesn't.
    if (Vector3.Dot(sun.direction, this.toSun) > -0.999998) sun.direction = this.toSun.scale(-1);
    const [v, plain] = [this.film.seen ?? VIEWS.plain, VIEWS.plain];
    sun.intensity = now.sun * (v.sun / plain.sun);
    sun.diffuse.set(...now.sunColor);
    sky.intensity = now.sky * (v.ambient / plain.ambient);
    sky.diffuse.set(...now.skyColor);
    sky.groundColor.set(...now.ground);
    const ip = scene.imageProcessingConfiguration;
    // Every change here makes Babylon look at all materials again: rarely, and in small steps
    // Good and evil still color what the hero sees, on top of the hour
    const contrast = Math.round(1.12 * (v.contrast / plain.contrast) * 50) / 50;
    const bright = Math.round(now.exposure * (v.exposure / plain.exposure) * 50) / 50;
    if (Math.abs(ip.exposure - bright) > 0.001) ip.exposure = shared.exposure = bright;
    if (Math.abs(ip.contrast - contrast) > 0.001) ip.contrast = shared.contrast = contrast;
    if (ip.colorCurves) ip.colorCurves.globalSaturation = now.saturation + v.saturation - plain.saturation;
    if (this.film.graphics === "full" && !this.haze) this.makeHaze();
    if (this.film.graphics !== "full" && this.haze) this.dropHaze();
    if (this.haze && !this.isHazy && this.haze.isReady()) {
      this.camera.attachPostProcess(this.haze, 0); // not before: while its shader is being made, there'd be no picture to work on
      this.isHazy = true;
    }
    const mode = this.isHazy ? 0 : 2;
    if (scene.fogMode !== mode) scene.fogMode = mode;
    scene.fogDensity = now.thick * 0.8 * v.haze;
    scene.fogColor.set(...(now.haze.map((v) => Math.pow(v, 1 / 1.6)) as RGB));

    // The two nearest lamps shine for real. The others only look like it.
    const dark = Math.min(1, Math.max(0, (now.exposure - 1.02) / 0.14)) * (this.hour > 12 || this.hour < 7 ? 1 : 0);
    this.dark = dark;
    const near = LAMPS.map((p, k) => ({ p, power: k < STREET ? 150 : 34, d: Math.hypot(p[0] - hero.x, p[2] - hero.z) })).sort((a, b) => a.d - b.d);
    this.lamps.forEach((l, i) => {
      const { p, d, power } = near[i];
      l.position.set(...p);
      // Fades out before another one takes its place
      const next = near[this.lamps.length].d;
      l.intensity = power * dark * Math.min(1, Math.max(0, (next - d) / 3 + (i === 0 ? 0.4 : 0)));
    });
  }

  private paintSky(): void {
    const { now, sky } = this;
    Object.assign(sky, { top: now.top, middle: now.middle, horizon: now.horizon, glow: now.glow, cloudColor: now.cloud, cloudShade: now.shade, stars: now.stars, below: toHex(now.haze.map((v) => Math.pow(Math.min(1, v), 1 / 2.2)) as RGB) });
    this.skySun.copyFrom(this.toSun).scaleInPlace(-1);
    if (this.isNight) this.skySun.set(0, 1, 0); // it's under our feet
    this.planetSun.set(-Math.cos(((this.hour - RISE) / (SET - RISE)) * Math.PI) * 0.75, -0.35, 0.55);
    if (this.isNight) this.planetSun.set(0.45, -0.25, 0.75);
    const c = (v: RGB, s: number) => new Color3(v[0] * s, v[1] * s, v[2] * s);
    this.lighting.repaint(surroundings(c(now.skyColor, 0.55 * now.sky), c(now.haze, 0.85), c(now.ground, 0.4), c(now.sunColor, this.isNight ? 0.2 : Math.min(1, now.sun / 5)), this.toSun), 0.85);
  }

  private makeHaze(): void {
    const { scene, camera } = this;
    const depth = scene.enableDepthRenderer(camera, false, true);
    let age = 0; // it fades in: the first pictures don't know yet how far away things are, and would be all fog
    const p = (this.haze = new PostProcess("haze", "haze", ["inv", "eye", "sun", "hazeA", "hazeB", "k", "far"], ["depthSampler"], 1, null, 2, scene.getEngine(), false, null, 2));
    p.onApply = (e) => {
      const { now } = this;
      e.setMatrix("inv", Matrix.Invert(camera.getTransformationMatrix()));
      e.setVector3("eye", camera.globalPosition);
      e.setVector3("sun", this.toSun);
      e.setFloat3("hazeA", ...now.haze);
      e.setFloat3("hazeB", ...now.glare);
      e.setFloat4("k", now.thick * (this.film.seen?.haze ?? 1) * Math.min(1, Math.max(0, age++ - 15) / 25), 0.09, this.isNight ? 0 : 1, 0);
      e.setFloat2("far", camera.minZ, camera.maxZ);
      e.setTexture("depthSampler", depth.getDepthMap());
    };
  }
  private dropHaze(): void {
    if (!this.haze) return;
    if (this.isHazy) this.camera.detachPostProcess(this.haze);
    this.isHazy = false;
    this.haze.dispose(this.camera);
    this.haze = null;
    this.scene.disableDepthRenderer(this.camera);
  }

  /** The costly things are for Full graphics only. */
  private setDetail(): void {
    const { shadows } = this.lighting;
    this.detail = this.film.graphics;
    void setPeopleDetail(this.detail);
    const fine = this.detail === "full";
    slim(shadows);
    shadows.mapSize = fine ? 4096 : 2048;
    if (fine) {
      shadows.useContactHardeningShadow = true;
      shadows.contactHardeningLightSizeUVRatio = 0.014;
    } else shadows.usePercentageCloserFiltering = true;
    shadows.normalBias = fine ? 0.02 : 0.03;
    shadows.bias = fine ? 0.0012 : 0.002;
    const ground = this.scene.getMaterialByName("dirt (real)");
    for (const t of ground?.getActiveTextures() ?? []) t.anisotropicFilteringLevel = fine ? 16 : this.detail === "light" ? 2 : 8;
  }

  private turn(on: boolean): void {
    this.isOn = on;
    const shadows = this.lighting.shadows;
    if (on) {
      // Edges soften with distance from what throws them.
      this.setDetail();
      this.untilSky = 0;
      return;
    }
    shadows.mapSize = 2048;
    shadows.usePercentageCloserFiltering = true;
    shadows.normalBias = 0.03;
    shadows.bias = 0.002;
    this.dropHaze();
    this.scene.fogMode = 2;
    for (const l of this.lamps) l.intensity = 0;
    Object.assign(this.sky, this.before.sky);
    this.skySun.copyFrom(this.before.sun);
    this.planetSun.copyFrom(this.before.planets);
    this.film.again();
    this.lighting.again();
  }
  get isRunning(): boolean {
    return this.isOn;
  }
}

