// ─────────────────────────────────────────────────────────────────────────────
// WATER — fountains that dance, pools, and a face in falling water.
//
// The graphics card does all of it. A drop knows where it starts, how fast, and when; where it
// is now follows from the clock. So a few thousand drops cost one draw, and nothing is stored.
// A rope of water works the same way: what you see halfway along left the nozzle a second ago.
// That's why a gap in the water travels over your head like the water does.
// ─────────────────────────────────────────────────────────────────────────────

import { LAKE } from "../config/lakeData";
import { Mesh, MeshBuilder, Vector3, type Scene } from "../core/babylon";
import { ShaderMaterial, VertexData, type BaseTexture } from "../core/babylonModels";
import { cloudy, COMMON, film } from "../look/skies";

const G = 9.8;
const STEPS = LAKE.dance.steps.map((s) => ["tunnel", "chase", "answer", "fish"].indexOf(s));

/** When is there water? t: the moment it left. row: which arch, side: -1 or 1. */
const DANCE = `
  const float STEPS[${STEPS.length}] = float[${STEPS.length}](${STEPS.map((s) => s.toFixed(1)).join(", ")});
  float flows(float t, float row, float side) {
    float n = t / ${LAKE.dance.seconds.toFixed(1)}; float step_ = STEPS[int(mod(floor(n), ${STEPS.length.toFixed(1)}))];
    if (step_ < 0.5) return 1.0;
    float beat = step_ < 1.5 ? fract(t * 0.42 - row * 0.155) : step_ < 2.5 ? fract(t * 0.5 + side * 0.25) : fract(t * 0.95 - row * 0.21 + side * 0.25), much = step_ < 1.5 ? 0.54 : step_ < 2.5 ? 0.48 : 0.26;
    return smoothstep(0.0, 0.05, beat) * smoothstep(much, much - 0.05, beat);
  }`;
/** How high the tall jets go. */
const RISE = `float rises(float t, float row) { return 0.62 + 0.38 * sin(t * 0.9 + row * 1.1) * sin(t * 0.23 + row * 0.35); }`;
const END = `
  uniform vec4 fog; uniform vec3 eye;
  vec3 fogged(vec3 c, vec3 p) { float d = length(p - eye) * fog.w; return mix(pow(fog.rgb, vec3(2.2)), c, exp(-d * d)); }`;

const ROPE_V = `precision highp float; attribute vec3 position; attribute vec3 normal; attribute vec4 color; attribute vec2 uv;
  uniform mat4 world, viewProjection; uniform float time; uniform sampler2D cloudy; varying vec3 vP, vN; varying vec4 vC; varying vec2 vUV; varying float vOn;
  ${DANCE}
  void main() {
    // color: seconds from nozzle to landing, arch number (or -1: always on), side, how thick
    float age = uv.x * color.x, left = time - age; vOn = color.y < -0.5 ? 1.0 : flows(left, color.y, color.z);
    float wob = textureLod(cloudy, vec2(left * 0.31 + color.y * 0.17, color.z * 0.21 + 0.4), 0.0).r - 0.5, fine = textureLod(cloudy, vec2(left * 2.3 + color.y * 0.3, 0.13 + color.z * 0.1), 0.0).g - 0.5;
    float r = color.w * (0.8 + 0.5 * uv.x + (0.9 * wob + 1.1 * fine) * (0.25 + uv.x)) * smoothstep(0.0, 0.5, vOn);
    vec3 p = position + normal * r + vec3(0.0, wob * 0.16 * uv.x, (wob * 0.22 + fine * 0.05) * uv.x);
    vec4 w = world * vec4(p, 1.0); vP = w.xyz; vN = normal; vC = color; vUV = uv; gl_Position = viewProjection * w; }`;
const ROPE_F = `${COMMON}${END} varying vec3 vP, vN; varying vec4 vC; varying vec2 vUV; varying float vOn;
  void main() {
    if (vOn < 0.05) discard;
    vec3 v = normalize(eye - vP), n = normalize(vN); float left = time - vUV.x * vC.x, around = vUV.y * 3.0 + vC.y * 0.37 + vC.z * 0.2;
    float run = rough(vec2(left * 0.9, around * 0.45)).r, fine = rough(vec2(left * 2.6, around * 1.3 + 0.3)).g, lump = rough(vec2(left * 2.2 + vC.y, 0.7)).b;
    n = normalize(n + vec3(run, fine, lump) * 0.7); float edge = pow(1.0 - abs(dot(n, v)), 2.0);
    // Lamps sit at both nozzles: the light runs along inside the water, as in glass
    float lit = 0.62 + 1.2 * exp(-vUV.x * 4.5) + 0.9 * exp(-(1.0 - vUV.x) * 6.0), threads = max(0.0, run * 1.3 + 0.15) * 0.6 + pow(max(0.0, fine * 1.4), 2.0);
    vec3 warm = vec3(1.0, 0.74, 0.47), c = warm * lit * (0.10 + 0.95 * threads) + mix(vec3(0.42, 0.36, 0.74), warm, 0.45) * edge * 0.9;
    c += warm * 2.6 * pow(max(0.0, n.y * 0.55 + lump * 0.8), 7.0);
    gl_FragColor = develop(fogged(c, vP), clamp(0.24 + 0.55 * edge + 0.85 * threads + 0.2 * vUV.x * max(0.0, lump + 0.5), 0.0, 0.92) * smoothstep(0.05, 0.4, vOn)); }`;

const DROP_V = `precision highp float; attribute vec3 position; attribute vec3 normal; attribute vec2 uv; attribute vec4 color; attribute vec2 uv2;
  uniform mat4 world, viewProjection; uniform float time; uniform vec3 eye; uniform vec2 pit; varying vec2 vUV; varying vec3 vP; varying float vA;
  ${DANCE} ${RISE}
  void main() {
    // normal: speed at the start. color: a number of its own, seconds in the air, kind, size. uv2: row, side
    float T = color.y, clock = time + color.x * T, age = mod(clock, T), left = time - age, k = 1.0, on = 1.0; vec3 v0 = normal;
    if (color.z < 0.5) { k = sqrt(rises(left, uv2.x)); v0.y *= k; v0.xz *= 0.6 + 0.4 * k; }                                  // tall jets
    else if (color.z < 1.5) on = flows(left, uv2.x, uv2.y);                                                                    // what an arch loses on the way
    else if (color.z < 2.5) on = flows(left - uv2.y * sign(uv2.y), uv2.x, sign(uv2.y));                                       // where it lands
    else if (color.z < 3.5) { k = sqrt(mix(pit.x, pit.y, 1.0) * (0.55 + 0.45 * sin(left * 2.1 + uv2.x * 1.9))); v0.y *= k; }   // around the Pit
    vec3 p = position + v0 * age - vec3(0.0, ${(G / 2).toFixed(2)} * age * age, 0.0); vec3 v = v0 - vec3(0.0, ${G.toFixed(1)} * age, 0.0);
    vec3 way = normalize(v + vec3(1e-4)), side = normalize(cross(way, eye - (world * vec4(p, 1.0)).xyz));
    float size = color.w; p += side * uv.x * size + way * uv.y * (size * 2.0 + length(v) * 0.022);
    vA = on * smoothstep(0.0, 0.05, age) * smoothstep(0.0, 0.1, v0.y * ${(2 / G).toFixed(4)} - age); if (p.y < ${(LAKE.pools.level - 0.04).toFixed(2)} && color.z < 2.5) vA = 0.0;
    vec4 w = world * vec4(p, 1.0); vP = w.xyz; vUV = uv; gl_Position = vA < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : viewProjection * w; }`;
const DROP_F = `${COMMON}${END} varying vec2 vUV; varying vec3 vP; varying float vA;
  void main() { float a = max(0.0, 1.0 - vUV.x * vUV.x) * max(0.0, 1.0 - vUV.y * vUV.y) * vA; if (a < 0.02) discard;
    float low = exp(-max(0.0, vP.y - 0.5) * 0.55); gl_FragColor = develop(fogged(mix(vec3(0.62, 0.58, 0.82), vec3(1.0, 0.76, 0.5) * 1.25, 0.3 + 0.7 * low) * 1.5, vP), a * 0.75); }`;

const MIST_V = `precision highp float; attribute vec3 position; attribute vec2 uv; attribute vec4 color; uniform mat4 world, viewProjection; uniform float time; uniform vec3 eye; uniform vec2 pit; varying vec2 vUV; varying vec3 vP; varying vec4 vC;
  ${RISE} ${DANCE}
  void main() { // color: row, kind, height, width
    float h = color.z; if (color.y < 0.5) h *= rises(time - 0.4, color.x); else if (color.y > 1.5) h *= pit.y * (0.55 + 0.45 * sin((time - 0.3) * 2.1 + color.x * 1.9));
    vec4 w = world * vec4(position, 1.0); vec3 to = eye - w.xyz; vec3 side = normalize(vec3(to.z, 0.0, -to.x)); w.xyz += side * uv.x * color.w + vec3(0.0, uv.y * h * 1.06, 0.0); vP = w.xyz; vUV = uv; vC = color; gl_Position = viewProjection * w; }`;
const MIST_F = `${COMMON}${END} ${DANCE} varying vec2 vUV; varying vec3 vP; varying vec4 vC;
  void main() { float t = vUV.y; float wide = 0.18 + 0.6 * pow(1.0 - t, 0.8) * (0.5 + 0.5 * t) + 0.22 * t * (1.0 - t); float body = exp(-pow(vUV.x / wide, 2.0) * 2.4);
    float n = 0.5 + 0.5 * rough(vec2(vUV.x * 0.16 + vC.x * 0.13, t * 0.22 - time * 0.19)).r, m = 0.5 + 0.5 * rough(vec2(vUV.x * 0.4 + vC.x * 0.31, t * 0.6 - time * 0.52)).g;
    float a = body * n * (0.35 + m) * smoothstep(1.0, 0.72, t) * smoothstep(0.0, 0.08, t) * (vC.y > 0.5 && vC.y < 1.5 ? 0.35 : 0.52);
    if (a < 0.01) discard; gl_FragColor = develop(fogged(mix(vec3(0.5, 0.44, 0.66), vec3(1.0, 0.72, 0.46) * 1.15, exp(-t * 2.2)) * 1.3, vP), clamp(a, 0.0, 0.8)); }`;

const POOL_V = `precision highp float; attribute vec3 position; attribute vec2 uv; uniform mat4 world, viewProjection; varying vec3 vP; varying vec2 vUV; varying vec3 vL;
  void main() { vec4 w = world * vec4(position, 1.0); vP = w.xyz; vL = position; vUV = uv; gl_Position = viewProjection * w; }`;
const POOL_F = `${COMMON}${END} varying vec3 vP; varying vec2 vUV; varying vec3 vL; uniform sampler2D mirror; uniform vec4 facts; uniform vec2 size;
  void main() {
    vec2 p = vP.xz; vec2 a = rough(p * 0.055 + vec2(time * 0.021, time * 0.013)).rg, b = rough(p * 0.16 - vec2(time * 0.046, -time * 0.033)).gr, c_ = rough(p * 0.43 + vec2(-time * 0.09, time * 0.12)).rg;
    vec2 lean = a * 0.05 + b * 0.07 + c_ * 0.05; vec3 n = normalize(vec3(lean.x, 1.0, lean.y)), v = normalize(eye - vP); float f = 0.03 + 0.97 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 4.0);
    vec3 r = reflect(-v, n); vec3 sky = mix(pow(vec3(0.36, 0.20, 0.42), vec3(2.2)), pow(vec3(0.10, 0.07, 0.24), vec3(2.2)), smoothstep(0.0, 0.5, r.y));
    vec3 seen = facts.x > 0.01 ? mix(sky, textureLod(mirror, clamp(gl_FragCoord.xy * size + lean * 0.5, 0.002, 0.998), 0.8).rgb, facts.x) : sky;
    // Lamps under water: light that wanders over the bottom
    float web = pow(1.0 - abs(rough(p * 0.17 + lean * 1.5 + time * 0.012).r), 16.0) + 0.7 * pow(1.0 - abs(rough(p * 0.31 - lean * 1.5 - time * 0.017).g), 18.0);
    float near = facts.y > 0.5 ? exp(-pow((abs(vL.x) - ${LAKE.arch.from.toFixed(1)}) * 0.75, 2.0)) + 0.8 * exp(-pow((abs(vL.x) - ${LAKE.tall.x.toFixed(1)}) * 0.7, 2.0)) : 0.8;
    vec3 deep = vec3(0.008, 0.045, 0.065) + mix(vec3(0.10, 0.42, 0.46), vec3(1.0, 0.72, 0.42), 0.55) * near * (0.09 + 0.42 * web) + vec3(0.05, 0.25, 0.30) * web * 0.22;
    gl_FragColor = develop(fogged(mix(deep, seen * 1.1, clamp(f * 1.15, 0.0, 1.0)) + vec3(1.0, 0.8, 0.55) * pow(max(0.0, c_.x * 0.6 + b.y * 0.5), 5.0) * near * 2.0, vP), 1.0); }`;

/** Two eyes and a mouth, where the light falls through the water. The same face as before: it blinks when it thinks. */
const FACE_F = `${COMMON}${END} varying vec3 vP; varying vec2 vUV; varying vec3 vL;
  float box_(vec2 p, vec2 at, vec2 h, float soft) { vec2 d = abs(p - at) - h; return smoothstep(soft, -soft, max(d.x, d.y)); }
  void main() {
    vec2 p = vL.xy; float thread = 0.0, drop = 0.0, strand = 0.0; // three curtains behind each other, each of thin threads that break into drops
    for (int i = 0; i < 3; i++) {
      float k = float(i), dense = 21.0 + 8.0 * k, x = p.x * dense + k * 3.7, col = floor(x), own = fract(sin(col * 91.7 + k * 13.1) * 4375.5), fall = p.y * (0.20 + 0.06 * own) + time * (1.0 + 0.45 * own + 0.1 * k);
      float n = rough(vec2(own * 7.3, fall * 0.42)).r, m = rough(vec2(own * 3.1 + 0.5, fall * 1.9)).g, off = (fract(x) - 0.5) * 2.0 + n * 0.5; float far = smoothstep(0.35, 0.9, fwidth(p.x) * dense), s_ = mix(smoothstep(0.55 + 0.3 * n, 0.0, abs(off)), 0.3, far); // too fine to see: an even gray, or it would shimmer
      strand += s_ * (0.45 + 0.75 * max(0.0, n + 0.35)) * 0.55; thread += n * 0.33; drop += s_ * pow(max(0.0, m * 1.15), 2.0);
    }
    // From far away you don't see threads, but where more water comes down
    float veil = rough(vec2(p.x * 0.55, p.y * 0.045 + time * 0.42)).r, clump = max(0.0, rough(vec2(p.x * 0.8 + 0.4, p.y * 0.10 + time * 0.75)).g);
    thread = 0.5 + 0.5 * thread; float sheet = 0.5 + 0.5 * rough(vec2(p.x * 0.09, p.y * 0.05 + time * 0.11)).b;
    vec2 q = p + vec2(rough(vec2(p.y * 0.12 + time * 0.16, time * 0.03)).r * 0.08, (drop - 0.25) * 0.10); float blink = mod(time, 5.3) < 0.16 ? 0.08 : 1.0, look = sin(time * 0.6) * 0.25, talk = 1.0 + max(0.0, sin(time * 2.1)) * 0.25;
    float eyes = box_(q, vec2(-2.0 + look, 5.4), vec2(0.55, 0.75 * blink), 0.05) + box_(q, vec2(2.0 + look, 5.4), vec2(0.55, 0.75 * blink), 0.05);
    float up = max(0.0, abs(q.x) - 1.45); float mouth = smoothstep(0.05, -0.05, abs(q.y - 3.08 - up * 0.62) - 0.17 * talk) * smoothstep(2.48, 2.38, abs(q.x));
    float on = clamp(eyes + mouth, 0.0, 1.0); float glow = exp(-length(vec2(max(0.0, abs(abs(p.x - look) - 2.0) - 0.5), max(0.0, abs(p.y - 5.4) - 0.7))) * 1.5) + 0.8 * exp(-length(vec2(max(0.0, abs(p.x) - 2.2), p.y - 3.15)) * 1.6);
    float wet = clamp(strand * (0.35 + 0.65 * thread) + 0.5 * drop, 0.0, 1.6); vec3 dark = vec3(0.018, 0.05, 0.13) * (0.5 + 0.9 * sheet) + vec3(0.10, 0.22, 0.5) * wet * (0.18 + 0.34 * sheet); dark = dark * (0.62 + 0.85 * (0.5 + 0.5 * veil)) + vec3(0.16, 0.26, 0.5) * clump * clump * 1.5;
    vec3 c = dark + vec3(1.0, 0.56, 0.18) * glow * (0.05 + 0.22 * wet) + vec3(1.0, 0.56, 0.14) * on * (0.42 + 1.9 * wet) * (0.8 + 0.45 * veil + 0.7 * clump); c += vec3(0.7, 0.8, 1.0) * drop * (0.25 + 0.5 * sheet);
    c *= smoothstep(0.0, 0.25, 7.75 - p.y) * 0.6 + 0.4; c += vec3(0.75, 0.8, 1.0) * smoothstep(0.55, 0.0, p.y - 0.5) * (0.12 + 0.35 * max(0.0, drop + 0.3)); // where it splashes
    gl_FragColor = develop(fogged(c, vP), 1.0); }`;

const GLASS_V = `precision highp float; attribute vec3 position; attribute vec3 normal; attribute vec4 builtLit; uniform mat4 world, viewProjection; uniform float time; varying vec3 vP, vN, vC;
  void main() { float s = sin(time * 0.7 + position.x * 1.7 + position.z * 1.3); vec4 w = world * vec4(position + vec3(s * 0.012, cos(time * 0.9 + position.x * 2.0) * 0.016, s * 0.010), 1.0); vP = w.xyz; vN = normalize(normal + vec3(s, 0.0, -s) * 0.05); vC = pow(builtLit.rgb, vec3(2.2)); gl_Position = viewProjection * w; }`;
const GLASS_F = `${COMMON}${END} uniform vec3 middle; varying vec3 vP, vN, vC;
  void main() {
    vec3 v = normalize(eye - vP), n = normalize(vN); if (dot(n, v) < 0.0) n = -n; float edge = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.4); float run = rough(vP.xz * 0.35 + vP.y * 0.2).r;
    vec3 l = normalize(middle + vec3(0.0, 0.2, 0.0) - vP); float through = 0.35 + 0.65 * pow(max(0.0, dot(-v, l)), 2.0), front = max(0.0, dot(n, l));
    vec3 c = vC * (0.16 + 1.15 * through + 0.35 * front) * (1.0 + 0.5 * run) + vC * vC * 1.1 * edge; vec3 h = normalize(l + v); c += vec3(1.0, 0.88, 0.7) * (pow(max(0.0, dot(n, h)), 90.0) * 7.0 + edge * 0.34 + 0.10 * pow(0.5 + 0.5 * reflect(-v, n).y, 3.0));
    gl_FragColor = develop(fogged(c, vP), 0.84 + 0.16 * edge); }`;

/** A list of corners that grows. */
class Pile {
  p: number[] = []; n: number[] = []; c: number[] = []; u: number[] = []; w: number[] = []; i: number[] = [];
  mesh(name: string, scene: Scene): Mesh {
    const m = new Mesh(name, scene);
    const d = new VertexData();
    [d.positions, d.normals, d.colors, d.uvs, d.indices] = [this.p, this.n, this.c, this.u, this.i];
    if (this.w.length > 0) d.uvs2 = this.w;
    d.applyToMesh(m);
    return m;
  }
  quad(at: readonly number[], n: readonly number[], c: readonly number[], w: readonly number[] = [], corners: readonly [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]): void {
    const o = this.p.length / 3;
    for (const [x, y] of corners) {
      this.p.push(...at);
      this.n.push(...n);
      this.c.push(...c);
      this.u.push(x, y);
      this.w.push(...w);
    }
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
}

export interface Mirrored { texture: BaseTexture | null; strength: number }

export class Water {
  readonly meshes: Mesh[] = [];
  /** Worth seeing in a polished floor. */
  readonly mirrored: Mesh[] = [];
  private readonly mats: ShaderMaterial[] = [];
  /** 0 calm .. 1: you're fighting in the Pit. */
  private heat = 0;

  constructor(private readonly scene: Scene, at: Vector3, private readonly mirror: Mirrored) {
    let s = 4711;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const bell = () => (rnd() + rnd() + rnd()) / 1.5 - 1;
    const { arch, pools, tall } = LAKE;
    const H = arch.height;
    const flight = 2 * Math.sqrt((2 * H) / G);
    const ropes = new Pile(), drops = new Pile(), mist = new Pile();
    const rope = (way: (u: number) => Vector3, c: readonly number[], rings: number) => {
      const o = ropes.p.length / 3;
      const sides = 7;
      for (let k = 0; k <= rings; k++) {
        const u = k / rings;
        const p = way(u);
        const t = way(Math.min(1, u + 0.01)).subtract(way(Math.max(0, u - 0.01))).normalize();
        const a = Vector3.Cross(t, new Vector3(0, 0, 1));
        if (a.lengthSquared() < 1e-3) a.set(1, 0, 0);
        a.normalize();
        const b = Vector3.Cross(t, a);
        for (let j = 0; j <= sides; j++) {
          const f = (j / sides) * Math.PI * 2;
          const n = a.scale(Math.cos(f)).add(b.scale(Math.sin(f)));
          ropes.p.push(p.x, p.y, p.z);
          ropes.n.push(n.x, n.y, n.z);
          ropes.c.push(...c);
          ropes.u.push(u, j / sides);
          if (k < rings && j < sides) {
            const q = o + k * (sides + 1) + j;
            ropes.i.push(q, q + 1, q + sides + 2, q, q + sides + 2, q + sides + 1);
          }
        }
      }
    };
    // The arch
    arch.at.forEach((z, row) => {
      for (const side of [-1, 1]) {
        const h = H + 0.2 * side * (row % 2 ? 1 : -1);
        const zz = z + side * arch.apart;
        rope((u) => new Vector3(side * arch.from * (1 - 2 * u), 0.5 + h * (1 - (2 * u - 1) ** 2), zz), [flight, row, side, arch.thick], 44);
        const [vx, vy] = [(-side * 2 * arch.from) / flight, (4 * h) / flight];
        for (let i = 0; i < 90; i++) drops.quad([side * arch.from, 0.5, zz], [vx * (1 + 0.012 * bell()), vy * (1 - 0.03 * rnd() ** 2), 0.09 * bell()], [rnd(), flight, 1, 0.006 + 0.008 * rnd()], [row, side]);
        // It lands: a ring of splashes. They know when the water above them left
        for (let i = 0; i < 46; i++) {
          const up = 1.6 + 2.2 * rnd();
          drops.quad([-side * arch.from, 0.47, zz], [bell() * 1.3 + vx * 0.12, up, bell() * 1.3], [rnd(), (2 * up) / G, 2, 0.007 + 0.010 * rnd()], [row, side * flight]);
        }
        mist.quad([-side * arch.from, 0.44, zz], [0, 1, 0], [row + 3, 1, 1.0, 0.75], [], [[-1, 0], [1, 0], [1, 1], [-1, 1]]);
      }
    });
    // Tall jets at the back of the pools
    for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
      const [x, z] = [side * tall.x, pools.z + (i - 2.6) * 2];
      const h = tall.height[0] + (tall.height[1] - tall.height[0]) * (0.5 + 0.5 * Math.sin(i * 1.7 + side));
      const v = Math.sqrt(2 * G * h);
      for (let k = 0; k < 150; k++) {
        const up = v * (1 - 0.18 * rnd() ** 2);
        drops.quad([x, 0.48, z], [bell() * 0.05 * v, up, bell() * 0.05 * v], [rnd(), (2 * up) / G, 0, 0.007 + 0.010 * rnd()], [i + side, side]);
      }
      mist.quad([x, 0.44, z], [0, 1, 0], [i + side, 0, h, 0.35 + h * 0.13], [], [[-1, 0], [1, 0], [1, 1], [-1, 1]]);
    }
    // Around the Pit
    LAKE.pitJets.forEach(([x, z], i) => {
      const v = Math.sqrt(2 * G); // for one meter: the shader makes it more
      for (let k = 0; k < 110; k++) {
        const up = v * (1 - 0.18 * rnd() ** 2);
        drops.quad([x, 0.06, z], [bell() * 0.32, up, bell() * 0.32], [rnd(), ((2 * up) / G) * Math.sqrt(LAKE.pitHeight.fight), 3, 0.007 + 0.010 * rnd()], [i, 1]);
      }
      mist.quad([x, 0.03, z], [0, 1, 0], [i, 2, 1, 0.5], [], [[-1, 0], [1, 0], [1, 1], [-1, 1]]);
    });
    // The fountain in the middle of the casino: thin threads from the bowl
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      rope((u) => new Vector3(Math.cos(a) * (0.88 + 0.16 * u), 1.62 - 1.16 * u * u, 1 + Math.sin(a) * (0.88 + 0.16 * u)), [0.5, -1, i / 18, 0.011], 8);
      for (let k = 0; k < 6; k++) { const up = 0.7 + rnd(); drops.quad([Math.cos(a) * 1.04, 0.47, 1 + Math.sin(a) * 1.04], [bell() * 0.35, up, bell() * 0.35], [rnd(), (2 * up) / G, 4, 0.006], [0, 0]); }
    }
    const make = (name: string, m: Mesh, vertexSource: string, fragmentSource: string, attributes: string[], uniforms: string[] = [], isSolid = false, isMirrored = true) => {
      const mat = new ShaderMaterial(name, scene, { vertexSource, fragmentSource }, { attributes, uniforms: ["world", "viewProjection", "film", "time", "fog", "eye", ...uniforms], samplers: ["cloudy", "mirror"], needAlphaBlending: !isSolid });
      mat.setTexture("cloudy", cloudy(scene));
      mat.backFaceCulling = false;
      if (!isSolid) {
        mat.disableDepthWrite = true;
        m.alphaIndex = 0; // before the Former Employee's darkness, which has to cover it
      }
      mat.onBindObservable.add(() => this.bind(mat, uniforms));
      m.material = mat;
      m.position.copyFrom(at);
      m.isPickable = false;
      m.metadata = { dark: true };
      m.alwaysSelectAsActiveMesh = name !== "water face" && name !== "pool";
      m.freezeWorldMatrix();
      m.setEnabled(false);
      this.meshes.push(m);
      if (isMirrored) this.mirrored.push(m);
      this.mats.push(mat);
      return m;
    };
    make("water ropes", ropes.mesh("water ropes", scene), ROPE_V, ROPE_F, ["position", "normal", "color", "uv"]);
    make("water drops", drops.mesh("water drops", scene), DROP_V, DROP_F, ["position", "normal", "uv", "color", "uv2"], ["pit"]);
    make("water mist", mist.mesh("water mist", scene), MIST_V, MIST_F, ["position", "uv", "color"], ["pit"]);
    const pond = (w: number, l: number, x: number, y: number, z: number, isLit: boolean, round = false) => {
      const m = round ? MeshBuilder.CreateDisc("pool", { radius: w, tessellation: 32 }, scene) : MeshBuilder.CreateGround("pool", { width: w, height: l }, scene);
      if (round) m.rotation.x = Math.PI / 2;
      m.position.set(x, y, z);
      m.bakeCurrentTransformIntoVertices();
      make("pool", m, POOL_V, POOL_F, ["position", "uv"], ["facts", "size", isLit ? "lit" : "plain"], true, false);
    };
    for (const side of [-1, 1]) pond(pools.width, pools.length, side * pools.x, pools.level, pools.z, true);
    pond(1.86, 0, 0, pools.level, 1, false, true);
    pond(0.84, 0, 0, 1.6, 1, false, true);
    const { face } = LAKE;
    pond(10.8, 0.9, 0, 0.5, 46.05, false);
    const wall = MeshBuilder.CreatePlane("water face", { width: face.width, height: face.top - face.bottom }, scene);
    wall.position.set(0, (face.top + face.bottom) / 2, face.z);
    wall.bakeCurrentTransformIntoVertices();
    make("water face", wall, POOL_V, FACE_F, ["position", "uv"], [], true);
  }

  /** Blown glass: the clouds of unpaid bills. Colors came in with the shapes. */
  glass(m: Mesh): void {
    const mat = new ShaderMaterial("glass bills", this.scene, { vertexSource: GLASS_V, fragmentSource: GLASS_F }, { attributes: ["position", "normal", "builtLit"], uniforms: ["world", "viewProjection", "film", "time", "fog", "eye", "middle"], samplers: ["cloudy"], needAlphaBlending: false });
    mat.setTexture("cloudy", cloudy(this.scene));
    mat.backFaceCulling = false;
    const middle = m.getBoundingInfo().boundingBox.centerWorld.clone();
    mat.onBindObservable.add(() => {
      this.bind(mat, []);
      mat.getEffect()?.setVector3("middle", middle);
    });
    m.material = mat;
    this.mats.push(mat);
  }

  private bind(mat: ShaderMaterial, uniforms: readonly string[]): void {
    const { scene, mirror } = this;
    const e = mat.getEffect();
    if (!e) return;
    e.setFloat4("film", film.later ? 1 : 0, film.exposure, film.contrast, 0);
    e.setFloat("time", (performance.now() / 1000 - this.since) % 9900);
    const c = scene.fogColor;
    e.setFloat4("fog", c.r, c.g, c.b, scene.fogDensity);
    if (scene.activeCamera) e.setVector3("eye", scene.activeCamera.globalPosition);
    if (uniforms.includes("pit")) e.setFloat2("pit", LAKE.pitHeight.calm, LAKE.pitHeight.calm + (LAKE.pitHeight.fight - LAKE.pitHeight.calm) * this.heat);
    if (uniforms.includes("facts")) {
      const g = scene.getEngine();
      e.setFloat4("facts", mirror.texture ? mirror.strength : 0, uniforms.includes("lit") ? 1 : 0, 0, 0);
      e.setFloat2("size", 1 / g.getRenderWidth(), 1 / g.getRenderHeight());
      e.setTexture("mirror", mirror.texture ?? cloudy(scene));
    }
  }

  /** The dance starts over whenever you arrive: first a tunnel to walk in through. */
  private since = 0;

  show(on: boolean): void {
    if (on) this.since = performance.now() / 1000 - 4; // the water has been up for a while
    for (const m of this.meshes) m.setEnabled(on);
  }

  update(dt: number, isFighting: boolean): void {
    this.heat += ((isFighting ? 1 : 0) - this.heat) * (1 - Math.exp(-dt * 0.8));
  }
}
