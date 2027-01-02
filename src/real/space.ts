// ─────────────────────────────────────────────────────────────────────────────
// SPACE — the lifelike sky out there: stars, a hard sun, planets with air, plasma and rocks.
//
// Everything is drawn by small programs on the graphics card. Only the planets have pictures
// (scripts/planets/): color, relief with clouds, and lights at night, in one file each.
// ─────────────────────────────────────────────────────────────────────────────

import { PLANET_TURNS, PLASMA, REAL_PLANETS, ROCKS, STARS, SUN_GOES, type RealPlanetId } from "../config/spaceData";
import { Color3, Mesh, MeshBuilder, Vector3, type Scene, type Texture, type TransformNode } from "../core/babylon";
import { ShaderMaterial, VertexBuffer, VertexData } from "../core/babylonModels";
import { smallTexture } from "../look/squeeze/squeeze";
import { cloudy, COMMON, film } from "../look/skies";
import { kindNumber } from "../look/surface";

const PICTURES = import.meta.glob("../assets/planets/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
export const TO_SUN = new Vector3(...SUN_GOES).scale(-1).normalize();

const VERTEX = `precision highp float; attribute vec3 position; attribute vec3 normal; attribute vec2 uv;
  #include<instancesDeclaration>
  uniform mat4 viewProjection; varying vec3 vAt; varying vec3 vN; varying vec3 vP; varying vec2 vUV; varying vec3 vEast; varying vec3 vNorth;
  void main() {
    #include<instancesVertex>
    mat3 turn = mat3(finalWorld); vAt = position; vUV = uv; vN = normalize(turn * normal); vec4 p = finalWorld * vec4(position, 1.0); vP = p.xyz; gl_Position = viewProjection * p; float a = uv.x * 6.2831853, t = uv.y * 3.14159265; vEast = turn * vec3(-sin(a), 0.0, cos(a)); vNorth = turn * vec3(-cos(t) * cos(a), sin(t), -cos(t) * sin(a));
  }`;
const HEAD = `${COMMON}
  varying vec3 vAt; varying vec3 vN; varying vec3 vP; varying vec2 vUV; varying vec3 vEast; varying vec3 vNorth; uniform vec3 eye, sun;`;

const SKY = `${HEAD}
  uniform vec3 sunColor; uniform float dust;
  float hash(vec3 p) { p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
  vec3 stars(vec3 d, float cells, float share, float size, float power) {
    vec3 a = abs(d); vec3 f = a.x > a.y && a.x > a.z ? vec3(d.yz / d.x, d.x > 0.0 ? 1.0 : 2.0) : a.y > a.z ? vec3(d.xz / d.y, d.y > 0.0 ? 3.0 : 4.0) : vec3(d.xy / d.z, d.z > 0.0 ? 5.0 : 6.0);
    vec2 g = f.xy * cells, id = floor(g); vec3 seed = vec3(id, f.z * 17.0 + cells); if (hash(seed) > share) return vec3(0.0);
    vec2 at = 0.3 + 0.4 * vec2(hash(seed + 3.1), hash(seed + 7.7)); float much = pow(hash(seed + 11.3), power), r = length(fract(g) - at);
    float px = max(length(fwidth(g)), 1e-4), s = max(size * (0.45 + 0.9 * much), px * 0.9);
    return mix(vec3(1.0, 0.82, 0.64), vec3(0.72, 0.85, 1.0), hash(seed + 5.5)) * smoothstep(s, s * 0.15, r) * (0.16 + 5.5 * much) * min(1.0, size / s * 1.4);
  }
  void main() {
    vec3 d = normalize(vAt); float s = dot(d, sun);
    float band = exp(-pow((dot(d, normalize(vec3(-0.35, 1.0, 0.45))) - 0.06 * fbm(d * 0.5)) / 0.24, 2.0));
    vec3 c = vec3(1.0, 0.93, 0.88) * dust * band * smoothstep(-0.35, 0.8, fbm(d * 0.7)) * (1.0 - 0.85 * smoothstep(0.02, 0.5, fbm(d * 1.3 + 20.0)));
    c += stars(d, 46.0, 0.12, 0.045, 9.0) + stars(d, 120.0, 0.06 + 0.26 * band, 0.06, 6.0) * 0.3;
    vec3 away = d - sun * s; float ray = atan(away.y, away.x + away.z * 0.5);
    c += lin(sunColor) * (smoothstep(0.99982, 0.99990, s) * 40.0 + exp((s - 1.0) / 0.0012) * 1.6 + exp((s - 1.0) / 0.012) * 0.16 * (0.8 + 0.2 * sin(ray * 9.0) * sin(ray * 23.0 + 1.0)));
    gl_FragColor = develop(c, 1.0);
  }`;

const PLANET = `${HEAD}
  uniform sampler2D map; uniform vec3 air; uniform vec2 facts; // thickness of the air, lights at night
  void main() {
    vec2 uv = vec2(vUV.x, clamp(vUV.y, 0.002, 0.998) / 3.0); vec2 gx = dFdx(uv), gy = dFdy(uv); const vec2 down = vec2(0.0, 1.0 / 3.0);
    vec3 N = normalize(vN), V = normalize(eye - vP), E = normalize(vEast), U = normalize(vNorth);
    vec3 c = lin(textureGrad(map, uv, gx, gy).rgb); vec3 more = textureGrad(map, uv + down, gx, gy).rgb; vec3 lights = lin(textureGrad(map, uv + down * 2.0, gx, gy).rgb);
    // Up close the picture runs out. Then something finer takes over
    float fine = noise3(vAt * 9.0) * 0.5 + noise3(vAt * 23.0) * 0.3; c *= 1.0 + 0.22 * fine;
    vec2 lean = (more.rg - 0.502) * 2.0; vec3 n = normalize(N + E * lean.x - U * lean.y); float l0 = dot(N, sun), l = dot(n, sun);
    vec2 away = vec2(dot(sun, E), -dot(sun, U) / 3.0 * 2.0) * 0.004; float shade = textureGrad(map, uv + down + away, gx, gy).b;
    float day = smoothstep(-0.05, 0.12, l0), white = smoothstep(0.02, 0.9, more.b);
    vec3 warm = mix(vec3(1.0, 0.5, 0.25), vec3(1.0), smoothstep(0.0, 0.3, l0));
    vec3 o = c * max(l, 0.0) * day * warm * (1.0 - 0.6 * smoothstep(0.1, 0.9, shade));
    o = mix(o, vec3(0.92, 0.93, 0.95) * max(l0, 0.0) * day * warm * (0.9 + 0.2 * fine), white * 0.92);
    o = o * 2.3 + lights * facts.y * smoothstep(0.08, -0.12, l0) * (1.0 - 0.85 * white) + c * 0.0035;
    float rim = pow(1.0 - max(dot(N, V), 0.0), 2.6); o = mix(o, lin(air) * 1.7, rim * 0.8 * facts.x * smoothstep(-0.12, 0.5, l0));
    gl_FragColor = develop(o, 1.0);
  }`;
/** How much air you look through: most along the edge, where the sun shines on it. */
const AIR = `${HEAD}
  uniform vec3 air; uniform vec2 facts;
  void main() {
    const float R = 1.05; vec3 N = normalize(vN), V = normalize(eye - vP); float mu = max(dot(N, V), 0.0), d = R * mu, b2 = R * R - d * d;
    float through = b2 > 1.0 ? 2.0 * d : d - sqrt(max(1.0 - b2, 0.0)); vec3 edge = normalize(N - V * mu + V * (b2 > 1.0 ? 0.0 : sqrt(max(1.0 - b2, 0.0))));
    float lit = smoothstep(-0.18, 0.45, dot(edge, sun)); float a = pow(through / 0.64, 1.7) * lit * facts.x;
    vec3 c = mix(lin(air), vec3(1.0, 0.42, 0.18), 0.5 * smoothstep(0.35, 0.0, lit) * step(0.001, lit)); gl_FragColor = vec4(develop(c * a * 2.0, 1.0).rgb, 1.0);
  }`;
const RING = `${HEAD}
  uniform vec3 air, middle; uniform vec2 facts;
  void main() {
    float r = length(vAt.xz); if (r < 1.32 || r > 2.3) discard; float t = (r - 1.32) / 0.98;
    float lines = 0.55 + 0.45 * sin(r * 61.0 + 3.0 * sin(r * 17.0)) * sin(r * 143.0) ; float a = smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.85, t) * (0.25 + 0.75 * lines) * (1.0 - 0.9 * exp(-pow((t - 0.62) / 0.025, 2.0)));
    vec3 from = vP - middle; float along = dot(from, sun); float off = length(from - sun * along) / facts.y; float dark = along < 0.0 ? smoothstep(0.97, 1.03, off) : 1.0;
    gl_FragColor = develop(lin(air) * (0.02 + 0.85 * dark), a * 0.72);
  }`;
/** Glowing gas: a hot core, a softer edge. facts: how it ends (1 a flame, 0 a shot), how bright. */
const GAS = `${HEAD}
  uniform vec3 core, around; uniform vec2 facts;
  void main() {
    float f = abs(dot(normalize(vN), normalize(eye - vP))); float t = vUV.y; float flick = 0.86 + 0.14 * sin(time * 47.0 + t * 21.0) + 0.3 * rough(vec2(t * 0.23 - time * 1.3, vUV.x * 0.5)).r;
    float body = smoothstep(0.05, 0.95, f); float end = mix(1.0, pow(1.0 - t, 1.25), facts.x);
    vec3 c = mix(lin(around), lin(core), pow(body, 2.4) * mix(1.0, 1.0 - 0.75 * t, facts.x)); gl_FragColor = vec4(develop(c * body * end * facts.y * mix(1.0, flick, facts.x), 1.0).rgb, 1.0);
  }`;

/** A bang without air: a flash, then a ball of burning gas that tears open and is gone. facts: age 0..1, a number of its own. */
const BANG = `${HEAD}
  uniform vec3 core, around; uniform vec2 facts;
  void main() {
    float f = abs(dot(normalize(vN), normalize(eye - vP))), age = facts.x; vec3 q = vAt * 1.6 + facts.y; float n = 0.5 + 0.5 * fbm(q * 0.6 + vec3(0.0, age * 0.4, 0.0)) + 0.12 * noise3(vAt * 2.4 + facts.y);
    float left = smoothstep(age * 1.25 - 0.12, age * 1.25 + 0.22, n); float heat = (1.0 - age) * (0.35 + 0.9 * n);
    vec3 c = mix(lin(around), lin(core), smoothstep(0.45, 0.95, heat)) * (0.12 + 1.5 * heat * heat); float soft = pow(smoothstep(0.02, 0.95, f), 1.6);
    gl_FragColor = vec4(develop((c * left + lin(core) * 2.2 * exp(-age * 24.0)) * soft, 1.0).rgb, 1.0);
  }`;

const hex = (h: string) => Color3.FromHexString(h);
function shader(name: string, fragmentSource: string, uniforms: string[], scene: Scene, adds = false, samplers: string[] = []): ShaderMaterial {
  // The sky is behind everything, however far that is
  const vertexSource = fragmentSource === SKY ? VERTEX.replace("* p; float a", "* p; gl_Position.z = gl_Position.w * 0.999999; float a") : VERTEX;
  const m = new ShaderMaterial(name, scene, { vertexSource, fragmentSource }, { attributes: ["position", "normal", "uv"], uniforms: ["world", "viewProjection", "film", "time", "eye", "sun", ...uniforms], samplers: ["cloudy", ...samplers], needAlphaBlending: adds });
  m.setTexture("cloudy", cloudy(scene));
  m.setVector3("sun", TO_SUN);
  m.onBindObservable.add(() => {
    const e = m.getEffect();
    e?.setFloat4("film", film.later ? 1 : 0, film.exposure, film.contrast, 0);
    e?.setFloat("time", (performance.now() / 1000) % 1000);
    if (scene.activeCamera) e?.setVector3("eye", scene.activeCamera.globalPosition);
  });
  if (adds) {
    m.alphaMode = 1; // only adds light
    m.disableDepthWrite = true;
  }
  return m;
}
function quiet<T extends Mesh>(m: T): T {
  m.isPickable = false;
  m.metadata = { dark: true };
  m.applyFog = false;
  return m;
}

/** A ball whose picture runs once around it: u from east to east, v from the north pole down. */
function globe(name: string, scene: Scene, radius: number, wide = 96, high = 64): Mesh {
  const [p, uv, index]: number[][] = [[], [], []];
  for (let j = 0; j <= high; j++) for (let i = 0; i <= wide; i++) {
    const [t, a] = [(j / high) * Math.PI, (i / wide) * Math.PI * 2];
    p.push(Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a));
    uv.push(i / wide, j / high);
    const k = j * (wide + 1) + i;
    if (j < high && i < wide) index.push(k, k + wide + 1, k + 1, k + 1, k + wide + 1, k + wide + 2);
  }
  const data = new VertexData();
  [data.positions, data.normals, data.uvs, data.indices] = [p.map((x) => x * radius), p, uv, index];
  const m = new Mesh(name, scene);
  data.applyToMesh(m);
  return quiet(m);
}

const pictures = new Map<string, Texture>();
const arrived = new Set<string>();

/** One of the planets. Its picture comes when somebody's about to look at it. */
export class RealPlanet {
  readonly meshes: Mesh[];
  private readonly ball: Mesh;
  private readonly ground: ShaderMaterial;
  private isAsked = false;

  constructor(private readonly scene: Scene, readonly id: RealPlanetId, at: Vector3, size: number) {
    const look = REAL_PLANETS[id];
    const r = size / 2;
    this.ball = globe(`real ${id}`, scene, 1);
    this.ground = shader(`real ${id}`, PLANET, ["air", "facts"], scene, false, ["map"]);
    this.ground.setColor3("air", hex(look.air));
    this.ground.setVector2("facts", { x: look.thick, y: look.night } as never);
    this.ball.rotation.set(...look.turn);
    this.ball.material = this.ground;
    const air = globe(`real ${id} air`, scene, 1.05);
    const gas = shader(`real ${id} air`, AIR, ["air", "facts"], scene, true);
    gas.setColor3("air", hex(look.air));
    gas.setVector2("facts", { x: look.thick, y: 0 } as never);
    air.material = gas;
    this.meshes = [this.ball, air];
    if (look.ring) {
      const ring = quiet(MeshBuilder.CreateGround(`real ${id} ring`, { width: 4.7, height: 4.7 }, scene));
      const dust = shader(`real ${id} ring`, RING, ["air", "middle", "facts"], scene);
      dust.needAlphaBlending = () => true;
      dust.disableDepthWrite = true;
      dust.backFaceCulling = false;
      dust.setColor3("air", hex(look.ring));
      dust.setVector3("middle", at);
      dust.setVector2("facts", { x: 0, y: r } as never);
      ring.material = dust;
      ring.rotation.set(0.42, 0, 0.3);
      this.meshes.push(ring);
    }
    for (const m of this.meshes) {
      m.position.copyFrom(at);
      m.scaling.setAll(r);
      m.isVisible = false;
    }
  }

  get isReady(): boolean {
    if (!this.isAsked) {
      this.isAsked = true;
      const url = PICTURES[`../assets/planets/${this.id}.webp`];
      let t = pictures.get(this.id);
      if (!t) {
        t = smallTexture(url, this.scene, { flip: false, onLoad: () => arrived.add(this.id), onError: (m) => console.warn(`The picture of ${this.id} didn't load`, m) });
        t.wrapU = 1;
        t.wrapV = 0;
        t.anisotropicFilteringLevel = 8;
        pictures.set(this.id, t);
      }
      this.ground.setTexture("map", t);
    }
    return arrived.has(this.id);
  }

  turn(time: number): void {
    this.ball.rotation.y = REAL_PLANETS[this.id].turn[1] + time * PLANET_TURNS;
  }
}

export function realSky(scene: Scene): Mesh {
  const dome = quiet(MeshBuilder.CreateSphere("real stars", { diameter: 1500, segments: 16, sideOrientation: 1 }, scene));
  const m = shader("real stars", SKY, ["sunColor", "dust"], scene);
  m.backFaceCulling = false;
  m.disableDepthWrite = true;
  m.setColor3("sunColor", hex(STARS.sun));
  m.setFloat("dust", STARS.dust);
  dome.material = m;
  dome.infiniteDistance = true;
  dome.isVisible = false;
  return dome;
}

/** Flames and shots. */
export function gas(scene: Scene, kind: keyof typeof PLASMA, isFlame: boolean): ShaderMaterial {
  const m = shader(`gas ${kind}${isFlame ? " flame" : ""}`, GAS, ["core", "around", "facts"], scene, true);
  m.setColor3("core", hex(PLASMA[kind][0]));
  m.setColor3("around", hex(PLASMA[kind][1]));
  m.setVector2("facts", { x: isFlame ? 1 : 0, y: isFlame ? 1.9 : 5 } as never);
  m.backFaceCulling = false;
  return m;
}

/** Bangs, a few at a time. */
export class Bangs {
  private readonly pool: { mesh: Mesh; look: ShaderMaterial; age: number; size: number; length: number }[];
  private next = 0;
  constructor(scene: Scene, parent: TransformNode) {
    this.pool = Array.from({ length: 8 }, (_, i) => {
      const mesh = quiet(MeshBuilder.CreateSphere("bang", { diameter: 2, segments: 20 }, scene));
      const look = shader(`bang ${i}`, BANG, ["core", "around", "facts"], scene, true);
      look.setColor3("core", hex("#fff3d6"));
      look.setColor3("around", hex("#ff5a14"));
      mesh.material = look;
      mesh.parent = parent;
      mesh.setEnabled(false);
      return { mesh, look, age: 9, size: 1, length: 1 };
    });
  }
  get meshes(): Mesh[] {
    return this.pool.map((b) => b.mesh);
  }
  add(x: number, y: number, z: number, size: number): void {
    const b = this.pool[this.next++ % this.pool.length];
    [b.age, b.size, b.length] = [0, size, 0.55 + size * 0.03];
    b.mesh.position.set(x, y, z);
    b.mesh.rotation.set(x, y, z);
    b.mesh.setEnabled(true);
  }
  update(dt: number): void {
    for (const b of this.pool) {
      if (!b.mesh.isEnabled(false)) continue;
      b.age += dt / b.length;
      if (b.age >= 1) b.mesh.setEnabled(false);
      b.mesh.scaling.setAll(b.size * (0.25 + 0.75 * (1 - (1 - Math.min(1, b.age)) ** 4)));
      b.look.setVector2("facts", { x: b.age, y: b.size * 3.7 } as never);
    }
  }
}

/** A round shape along its height, -0.5 to 0.5, from wide (the engine) to nothing. */
export function flameShape(scene: Scene): Mesh {
  const wide = (t: number) => 0.5 * (1 + 0.25 * Math.sin(t * 3)) * (1 - t) ** 0.7;
  return quiet(MeshBuilder.CreateLathe("flame", { shape: Array.from({ length: 15 }, (_, i) => new Vector3(wide(i / 14), i / 14 - 0.5, 0)), tessellation: 20, sideOrientation: 2 }, scene));
}
/** A shot: as long as it's high, round at both ends. */
export function shotShape(scene: Scene, name: string, radius: number, length: number): Mesh {
  const m = MeshBuilder.CreateCapsule(name, { radius, height: length, tessellation: 14, capSubdivisions: 5 }, scene);
  m.rotation.x = Math.PI / 2;
  m.bakeCurrentTransformIntoVertices();
  return quiet(m);
}

/** The same "random" number for the same spot in space, blended in between: -1..1. */
function noise(x: number, y: number, z: number): number {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const soft = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const [u, v, w] = [soft(x - i), soft(y - j), soft(z - k)];
  const at = (a: number, b: number, c: number) => {
    const s = Math.sin((i + a) * 127.1 + (j + b) * 311.7 + (k + c) * 74.7) * 43758.5453;
    return (s - Math.floor(s)) * 2 - 1;
  };
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v), mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w);
}

/** An asteroid, about 1 m across either way from its middle: lumps, dents, and holes where others hit it. */
export function asteroid(scene: Scene, seed: number, detail: number): Mesh {
  const m = quiet(MeshBuilder.CreateIcoSphere("asteroid", { radius: 1, subdivisions: detail, flat: false }, scene));
  const p = Float32Array.from(m.getVerticesData(VertexBuffer.PositionKind) as ArrayLike<number>);
  const holes = Array.from({ length: ROCKS.craters }, (_, i) => {
    const [a, h] = [i * 2.4 + seed * 1.7, 1 - (2 * (i + 0.5)) / ROCKS.craters];
    const s = Math.sqrt(1 - h * h);
    return { at: [s * Math.cos(a), h, s * Math.sin(a)], wide: 0.16 + 0.34 * Math.abs(noise(i * 3.3, seed, 0.5)) };
  });
  const color = hex(ROCKS.colors[seed % ROCKS.colors.length]);
  const colors = new Float32Array((p.length / 3) * 4);
  const shape = (x: number, y: number, z: number): [number, number] => {
    const q = seed * 9.1;
    let r = 1 + 0.42 * noise(x * 1.1 + q, y * 1.1, z * 1.1) + 0.22 * noise(x * 2.3 + q, y * 2.3, z * 2.3) + 0.1 * noise(x * 5 + q, y * 5, z * 5) + 0.045 * noise(x * 11 + q, y * 11, z * 11);
    let dark = 0.5 + 0.5 * noise(x * 3.1, y * 3.1 + q, z * 3.1);
    for (const c of holes) {
      const d = Math.acos(Math.min(1, x * c.at[0] + y * c.at[1] + z * c.at[2])) / c.wide;
      if (d > 1.7) continue;
      r += c.wide * (d < 1 ? 0.42 * (d * d - 1) : 0) + c.wide * 0.16 * Math.exp(-(((d - 1) / 0.22) ** 2));
      dark -= 0.35 * Math.exp(-d * d * 2);
    }
    return [r * 0.84, dark];
  };
  const normals = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) {
    const n = new Vector3(p[i], p[i + 1], p[i + 2]).normalize();
    const side = Vector3.Cross(n, Math.abs(n.y) < 0.9 ? Vector3.Up() : Vector3.Right()).normalize();
    const up = Vector3.Cross(n, side);
    const spot = (d: Vector3): Vector3 => d.normalize().scale(shape(d.x, d.y, d.z)[0]);
    const [r, dark] = shape(n.x, n.y, n.z);
    const e = 0.035;
    const a = spot(n.add(side.scale(e))).subtractInPlace(spot(n.subtract(side.scale(e))));
    const b = spot(n.add(up.scale(e))).subtractInPlace(spot(n.subtract(up.scale(e))));
    const lean = Vector3.Cross(a, b).normalize();
    if (Vector3.Dot(lean, n) < 0) lean.scaleInPlace(-1);
    p.set([n.x * r, n.y * r, n.z * r], i);
    normals.set([lean.x, lean.y, lean.z], i);
    const k = 0.62 + 0.5 * dark;
    colors.set([color.r * k, color.g * k, color.b * k, kindNumber("rock")], (i / 3) * 4);
  }
  m.setVerticesData(VertexBuffer.PositionKind, p);
  m.setVerticesData(VertexBuffer.NormalKind, normals);
  m.setVerticesData(VertexBuffer.ColorKind, colors);
  m.hasVertexAlpha = false;
  m.refreshBoundingInfo();
  return m;
}
