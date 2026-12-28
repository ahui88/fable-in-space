// ─────────────────────────────────────────────────────────────────────────────
// SKIES — everything far away: air, clouds, stars, nebulas and planets.
//
// Nothing here is a picture. The graphics card works out every pixel, so the sky is sharp on
// any screen, weighs nothing to download, and changes smoothly with how the hero sees things.
// ─────────────────────────────────────────────────────────────────────────────

import type { View } from "../config/viewData";
import { Color3, Matrix, Mesh, MeshBuilder, Texture, Vector2, Vector3, Vector4, type Scene } from "../core/babylon";
import { RawTexture, ShaderMaterial } from "../core/babylonModels";
import { hexSeen } from "./viewpoint";

export interface SkyLook {
  /** From straight up to the horizon, and what's under it. */
  top: string;
  middle: string;
  horizon: string;
  below: string;
  /** Around the sun. */
  glow: string;
  /** How high the horizon colors reach. 1 = normal. */
  reach?: number;
  /** 0..1 */
  clouds?: number;
  cloudColor?: string;
  cloudShade?: string;
  stars?: number;
  nebula?: [string, string, string];
}

export type PlanetKind = "rock" | "city" | "windows" | "stripes";
export interface PlanetLook {
  kind: PlanetKind;
  colors: [string, string, string];
  air: string;
  ring?: string;
}

/** Shared by all skies: is the finished picture developed later, or right here? */
export const film = { later: false, exposure: 1, contrast: 1, mode: "" };

/** For anything the graphics card draws by itself: soft noise, and colors that fit the film. */
export const COMMON = `
  precision highp float;
  uniform sampler2D cloudy; uniform vec4 film; uniform float time;
  vec4 rough(vec2 p) { return texture2D(cloudy, p) * 2.0 - 1.0; }
  float noise3(vec3 p) { vec3 w = pow(abs(normalize(p + 1e-4)), vec3(4.0)); w /= w.x + w.y + w.z;
    return rough(p.yz).r * w.x + rough(p.xz + 0.37).r * w.y + rough(p.xy + 0.71).r * w.z; }
  float fbm(vec3 p) { return noise3(p) * 0.62 + noise3(p * 2.7 + 5.0) * 0.36 + noise3(p * 7.1 + 9.0) * 0.2; }
  vec3 lin(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }
  vec4 develop(vec3 c, float a) {
    c *= 0.62;
    if (film.x > 0.5) return vec4(c, a);
    c *= film.y; c = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
    c = pow(c, vec3(1.0 / 2.2)); return vec4(clamp(mix(vec3(0.5), c, film.z), 0.0, 1.0), a);
  }`;

const VERTEX = `precision highp float; attribute vec3 position; attribute vec3 normal; uniform mat4 world; uniform mat4 viewProjection; varying vec3 vDir; varying vec3 vN; varying vec3 vP;
  void main() { vDir = position; vN = normalize(mat3(world) * normal); vec4 p = world * vec4(position, 1.0); vP = p.xyz; gl_Position = viewProjection * p; }`;

const SKY = `${COMMON}
  varying vec3 vDir; varying vec3 vN; varying vec3 vP;
  uniform vec3 top, middle, horizon, below, glow, cloudColor, cloudShade, neb1, neb2, neb3, sun; uniform vec4 amounts; uniform vec2 extra;
  // amounts: clouds, stars, nebula, reach. extra: polish, unused
  float hash(vec3 p) { p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
  vec3 starfield(vec3 d, float cells, float share, float size) {
    vec3 a = abs(d); vec3 f = a.x > a.y && a.x > a.z ? vec3(d.yz / d.x, d.x > 0.0 ? 1.0 : 2.0) : a.y > a.z ? vec3(d.xz / d.y, d.y > 0.0 ? 3.0 : 4.0) : vec3(d.xy / d.z, d.z > 0.0 ? 5.0 : 6.0);
    vec2 g = f.xy * cells, id = floor(g); vec3 seed = vec3(id, f.z * 17.0 + cells); float there = step(1.0 - share, hash(seed));
    vec2 at = 0.25 + 0.5 * vec2(hash(seed + 3.1), hash(seed + 7.7)); vec2 off = fract(g) - at; float bright = 0.25 + 0.75 * pow(hash(seed + 11.3), 5.0);
    float r = length(off), s = size * (0.5 + bright); float spot = smoothstep(s, s * 0.35, r) + 0.12 * smoothstep(s * 4.0, 0.0, r);
    float cross_ = extra.x * step(0.75, bright) * (smoothstep(s * 0.45, 0.0, abs(off.x)) * smoothstep(0.34, 0.0, abs(off.y)) + smoothstep(s * 0.45, 0.0, abs(off.y)) * smoothstep(0.34, 0.0, abs(off.x)));
    return mix(vec3(1.0, 0.86, 0.72), vec3(0.75, 0.87, 1.0), hash(seed + 5.5)) * there * bright * (spot + cross_);
  }
  void main() {
    vec3 d = normalize(vDir); float y = d.y, s = dot(d, sun);
    vec3 c = mix(lin(horizon), lin(middle), smoothstep(-0.02, 0.17 * amounts.w, y)); c = mix(c, lin(top), smoothstep(0.08 * amounts.w, 0.62 * amounts.w, y));
    c = mix(c, lin(below), smoothstep(0.0, -0.12, y));
    c += lin(glow) * (exp((s - 1.0) / 0.12) * 0.5 + exp((s - 1.0) / 0.015) * 0.9);
    if (amounts.z > 0.01) {
      vec3 w = vec3(fbm(d * 0.55), fbm(d * 0.55 + 3.0), fbm(d * 0.55 + 7.0)) * 0.2; vec3 q = d * 0.55 + w;
      float a = fbm(q), b = fbm(q * 1.4 + 11.0), dust = smoothstep(0.0, 0.55, fbm(q * 2.1 + 21.0));
      float lane = exp(-pow((dot(d, normalize(vec3(-0.45, 1.0, 0.35))) - 0.12 + 0.3 * a) / 0.42, 2.0));
      vec3 n = lin(neb1) * smoothstep(-0.25, 0.65, a) + lin(neb2) * smoothstep(-0.05, 0.7, b) * 0.9 + lin(neb3) * smoothstep(0.25, 0.95, a + b) * 1.1;
      c += n * lane * amounts.z * (1.0 - 0.55 * dust);
    }
    if (amounts.y > 0.01 && y > -0.95) c += (starfield(d, 22.0, 0.10, 0.045) * 1.6 + starfield(d, 60.0, 0.16, 0.09) * 0.7) * amounts.y * smoothstep(-0.05, 0.25, y + (amounts.z > 0.01 ? 2.0 : 0.0));
    if (amounts.x > 0.01 && y > 0.0) {
      vec2 p = d.xz / (y + 0.09) * vec2(0.055, 0.12) + vec2(time * 0.0006, 0.0); vec2 w = rough(p * 0.7).gb * 0.09;
      float k = rough(p + w).r * 0.62 + rough(p * 2.6 + w * 2.0).g * 0.34 + rough(p * 6.3 + w * 3.0).b * 0.17;
      float k2 = rough(p + w + sun.xz * 0.02).r * 0.62 + rough(p * 2.6 + w * 2.0 + sun.xz * 0.04).g * 0.34;
      float cover = smoothstep(0.30 - 0.55 * amounts.x, 0.95 - 0.5 * amounts.x, k + 0.12) * smoothstep(0.015, 0.16, y) * min(1.0, amounts.x * 1.5);
      vec3 lit = mix(lin(cloudShade), lin(cloudColor) * 1.15, clamp(0.55 + (k - k2) * 1.1 + 0.4 * exp((s - 1.0) / 0.4), 0.0, 1.0)); c = mix(c, lit, clamp(cover, 0.0, 0.92));
    }
    gl_FragColor = develop(c, 1.0);
  }`;

const PLANET = `${COMMON}
  varying vec3 vDir; varying vec3 vN; varying vec3 vP; uniform vec3 c1, c2, c3, air, sun, eye, veil; uniform vec4 facts; // kind, polish, haze behind, color strength
  void main() {
    vec3 n = normalize(vDir), N = normalize(vN), V = normalize(eye - vP); float kind = facts.x; float lam = dot(N, sun); vec3 c; float bump = 0.0; vec3 lights = vec3(0.0);
    if (kind < 0.5 || (kind > 0.5 && kind < 1.5)) {
      vec3 w = vec3(fbm(n * 0.5), fbm(n * 0.5 + 3.0), fbm(n * 0.5 + 7.0)) * 0.1; float h = fbm(n * 0.55 + w) + 0.55 * (0.4 - abs(fbm(n * 0.8 + w + 4.0)) * 1.6), h2 = fbm(n * 0.55 + w + sun * 0.012) + 0.55 * (0.4 - abs(fbm(n * 0.8 + w + 4.0 + sun * 0.012)) * 1.6);
      bump = clamp((h - h2) * 5.0, -0.6, 0.6) * (1.0 - 0.7 * facts.y); c = mix(mix(lin(c1), lin(c2), smoothstep(-0.7, 0.1, h)), lin(c3), smoothstep(0.1, 0.8, h));
      float cl = smoothstep(0.12, 0.75, fbm(n * vec3(0.5, 1.0, 0.5) + w * 1.5 + 17.0)) * 0.55 * (1.0 - 0.7 * facts.y); c = mix(c, vec3(0.9, 0.84, 0.78), cl);
      if (kind > 0.5) { vec2 g = rough(n.xz * 9.0 + n.y).rg; float city = smoothstep(0.05, 0.5, fbm(n * 1.1 + 30.0)); vec3 q = floor(n * 120.0); float on = step(0.86, fract(sin(dot(q, vec3(12.9, 78.2, 37.7))) * 43758.5)); lights = mix(vec3(1.0, 0.75, 0.35), vec3(1.0, 0.3, 0.6), step(0.5, fract(q.x * 0.37))) * on * city * 1.6; }
    } else if (kind < 2.5) {
      vec3 a = abs(n); vec2 u = (a.x > a.y && a.x > a.z ? n.yz : a.y > a.z ? n.xz : n.xy) / max(a.x, max(a.y, a.z)); vec2 g = u * 11.0, id = floor(g), f = fract(g); float pane = step(0.12, f.x) * step(0.14, f.y) * step(f.x, 0.88) * step(f.y, 0.86);
      float on = fract(sin(dot(id, vec2(12.9, 78.2)) + dot(sign(n), vec3(3.0, 5.0, 7.0)) * step(0.99, 1.0)) * 43758.5); c = mix(lin(c1), lin(c2), pane * 0.7); lights = lin(c3) * pane * step(0.55, on) * 0.75; 
    } else { float b = sin(n.y * 13.0 + 1.6 * fbm(n * 0.7)) * 0.5 + 0.5 + 0.25 * noise3(n * vec3(0.4, 2.6, 0.4)); c = mix(mix(lin(c1), lin(c2), smoothstep(0.0, 0.5, b)), lin(c3), smoothstep(0.5, 1.0, b)); }
    float gray = dot(c, vec3(0.3, 0.59, 0.11)); c = max(mix(vec3(gray), c, facts.w), 0.0);
    float rim = 1.0 - max(dot(N, V), 0.0), day = smoothstep(-0.2, 0.4, lam); if (kind > 1.5 && kind < 2.5) rim = 0.0;
    vec3 o = c * (max(lam + bump * smoothstep(-0.1, 0.25, lam), 0.0) * 1.15 + 0.02) + lights * (1.0 - 0.7 * smoothstep(0.0, 0.4, lam)); o = o * (1.0 - 0.5 * pow(rim, 2.2)) + lin(air) * pow(rim, 2.6) * day * 0.7;
    gl_FragColor = develop(mix(o, lin(veil), facts.z), 1.0);
  }`;
const HALO = `${COMMON}
  varying vec3 vDir; varying vec3 vN; varying vec3 vP; uniform vec3 air, sun, eye;
  void main() { vec3 N = normalize(vN), V = normalize(eye - vP); float f = abs(dot(N, V)); float a = pow(smoothstep(0.0, 0.5, f), 2.0) * smoothstep(-0.35, 0.7, dot(normalize(vDir), sun) + 0.15); gl_FragColor = develop(lin(air) * a * 0.7, a * 0.8); }`;
const RING = `${COMMON}
  varying vec3 vDir; varying vec3 vN; varying vec3 vP; uniform vec3 air; uniform vec4 facts;
  void main() { float r = length(vDir.xz) * 2.0; float a = smoothstep(0.62, 0.66, r) * smoothstep(1.0, 0.97, r) * (0.45 + 0.4 * sin(r * 70.0) * sin(r * 23.0)); gl_FragColor = develop(lin(air) * 0.9, a * 0.7 * (1.0 - facts.z)); }`;

/** Soft random clouds, four different ones in one picture that repeats without a seam. */
let clouds: { scene: Scene; texture: RawTexture } | null = null;
export function cloudy(scene: Scene): RawTexture {
  if (clouds?.scene === scene) return clouds.texture;
  const n = 256;
  const data = new Uint8Array(n * n * 4);
  let seed = 7919;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let ch = 0; ch < 4; ch++) {
    const sum = new Float32Array(n * n);
    for (let cells = 4, strength = 1; cells <= 64; cells *= 2, strength *= 0.5) {
      const grid = Float32Array.from({ length: cells * cells }, () => rand() * 2 - 1);
      const at = (i: number, j: number) => grid[((j + cells) % cells) * cells + ((i + cells) % cells)];
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const [u, v] = [(x / n) * cells, (y / n) * cells];
        const [i, j] = [Math.floor(u), Math.floor(v)];
        const soft = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
        const [s, t] = [soft(u - i), soft(v - j)];
        sum[y * n + x] += strength * ((at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t);
      }
    }
    for (let i = 0; i < n * n; i++) data[i * 4 + ch] = Math.max(0, Math.min(255, 127.5 + sum[i] * 105));
  }
  const t = RawTexture.CreateRGBATexture(data, n, n, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
  clouds = { scene, texture: t };
  scene.onDisposeObservable.addOnce(() => (clouds = null));
  return t;
}

const color = (hex: string) => Color3.FromHexString(hex);
function shader(name: string, fragmentSource: string, uniforms: string[], scene: Scene, blend = false): ShaderMaterial {
  const m = new ShaderMaterial(name, scene, { vertexSource: VERTEX, fragmentSource }, { attributes: ["position", "normal"], uniforms: ["world", "viewProjection", "film", "time", ...uniforms], samplers: ["cloudy"], needAlphaBlending: blend });
  m.setTexture("cloudy", cloudy(scene));
  m.onBindObservable.add(() => {
    const e = m.getEffect();
    e?.setFloat4("film", film.later ? 1 : 0, film.exposure, film.contrast, 0);
    e?.setFloat("time", (performance.now() / 1000) % 10000);
    if (uniforms.includes("eye") && scene.activeCamera) e?.setVector3("eye", scene.activeCamera.globalPosition);
  });
  return m;
}
const quiet = (m: Mesh) => {
  m.isPickable = false;
  m.metadata = { dark: true };
  m.applyFog = false;
};

/** Discs are made standing up. Rings lie flat. */
const TILT = Matrix.RotationX(Math.PI / 2);

/** The dome above one place. */
export class Sky {
  readonly dome: Mesh;
  private mat: ShaderMaterial;

  constructor(scene: Scene, private readonly look: SkyLook, private readonly sun: Vector3, size = 900) {
    this.mat = shader("sky", SKY, ["top", "middle", "horizon", "below", "glow", "cloudColor", "cloudShade", "neb1", "neb2", "neb3", "sun", "amounts", "extra"], scene);
    this.mat.backFaceCulling = false;
    this.dome = MeshBuilder.CreateSphere("sky", { diameter: size, segments: 12, sideOrientation: 1 }, scene);
    this.dome.material = this.mat;
    this.dome.infiniteDistance = true;
    quiet(this.dome);
  }

  see(v: View): void {
    const { look, mat } = this;
    for (const key of ["top", "middle", "horizon", "below"] as const) mat.setColor3(key, color(hexSeen(look[key], v)));
    mat.setColor3("glow", color(look.glow).scale(v.sun));
    mat.setColor3("cloudColor", color(hexSeen(look.cloudColor ?? "#ffffff", v)));
    mat.setColor3("cloudShade", color(hexSeen(look.cloudShade ?? "#8a8a9a", v)));
    const nebula = look.nebula ?? ["#000000", "#000000", "#000000"];
    nebula.forEach((c, i) => mat.setColor3(`neb${i + 1}`, color(c)));
    mat.setVector3("sun", this.sun.scale(-1).normalize());
    const clouds = look.clouds === undefined ? 0 : Math.min(1, look.clouds * (v.clouds / 0.6));
    mat.setVector4("amounts", new Vector4(clouds, look.stars ?? 0, look.nebula ? 0.95 - 0.55 * v.shine - 0.25 * v.wear : 0, look.reach ?? 1));
    mat.setVector2("extra", new Vector2(v.shine, 0));
  }
}

/** A planet or moon, with a rim of air, and maybe a ring. */
export class Planet {
  readonly meshes: Mesh[] = [];
  private mats: ShaderMaterial[] = [];

  /** @param haze how much of the sky in front of it you see, 0..1, and in what color */
  constructor(scene: Scene, name: string, private readonly look: PlanetLook, at: Vector3, size: number, private readonly sun: Vector3, private readonly haze = 0, private readonly veil = "#000000") {
    const make = (part: string, m: Mesh, source: string, blend: boolean) => {
      const mat = shader(`${name}${part}`, source, ["c1", "c2", "c3", "air", "sun", "eye", "veil", "facts"], scene, blend);
      m.material = mat;
      m.position.copyFrom(at);
      quiet(m);
      this.meshes.push(m);
      this.mats.push(mat);
      return mat;
    };
    const isBox = look.kind === "windows";
    const ball = isBox ? MeshBuilder.CreateBox(name, { size: size * 0.74 }, scene) : MeshBuilder.CreateSphere(name, { diameter: size, segments: 40 }, scene);
    ball.rotation.set(0, 0.4, 0.35);
    make("", ball, PLANET, false);
    if (!isBox) {
      const halo = make(" air", MeshBuilder.CreateSphere(`${name} air`, { diameter: size * 1.09, segments: 32, sideOrientation: Mesh.BACKSIDE }, scene), HALO, true);
      halo.alphaMode = 1; // it only adds light
      halo.disableDepthWrite = true;
    }
    if (look.ring) {
      const ring = MeshBuilder.CreateDisc(`${name} ring`, { radius: 0.5, tessellation: 96, sideOrientation: Mesh.DOUBLESIDE }, scene);
      ring.bakeTransformIntoVertices(TILT);
      ring.scaling.setAll(size * 2.1);
      ring.rotation.set(0.42, 0, 0.3);
      const m = make(" ring", ring, RING, true);
      m.backFaceCulling = false;
      m.disableDepthWrite = true;
    }
  }

  see(v: View): void {
    for (const m of this.mats) {
      this.look.colors.forEach((c, i) => m.setColor3(`c${i + 1}`, color(c)));
      m.setColor3("air", color(m.name.endsWith("ring") ? this.look.ring ?? this.look.air : this.look.air));
      m.setColor3("veil", color(hexSeen(this.veil, v)));
      m.setVector3("sun", this.sun.scale(-1).normalize());
      m.setVector4("facts", new Vector4(["rock", "city", "windows", "stripes"].indexOf(this.look.kind), v.shine, this.haze, v.color));
    }
  }
}

/** Reflections: a tiny picture of the surroundings, blurrier for rougher things. */
export function surroundings(up: Color3, side: Color3, down: Color3, sun: Color3, toSun: Vector3, size = 32): Uint8Array[] {
  // The six sides, in the order graphics cards want them.
  const sides: ((u: number, v: number) => [number, number, number])[] = [
    (u, v) => [1, -v, -u], (u, v) => [-1, -v, u], (u, v) => [u, 1, v], (u, v) => [u, -1, -v], (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1],
  ];
  return sides.map((dir) => {
    const out = new Uint8Array(size * size * 4);
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const [x, y, z] = dir(((i + 0.5) / size) * 2 - 1, ((j + 0.5) / size) * 2 - 1);
      const l = Math.hypot(x, y, z);
      const h = y / l;
      const s = (x * toSun.x + y * toSun.y + z * toSun.z) / l;
      const spot = Math.exp((s - 1) / 0.03) * 1.4 + Math.exp((s - 1) / 0.25) * 0.25;
      const t = Math.min(1, Math.abs(h) * (h > 0 ? 1.6 : 5));
      const [a, b] = [side, h > 0 ? up : down];
      const at = (j * size + i) * 4;
      for (const [k, c] of (["r", "g", "b"] as const).entries()) out[at + k] = Math.min(255, (a[c] * (1 - t) + b[c] * t + sun[c] * spot) * 255);
      out[at + 3] = 255;
    }
    return out;
  });
}
