// ─────────────────────────────────────────────────────────────────────────────
// DRAIN — what a Gravity Well looks like (issue #56): the ground becomes a
// whirlpool, a twister stands on it, pebbles are swept in. Then: a geyser.
// Also the outline that shows where it will open. Only looks, no rules.
//
// The graphics card does the moving. We only tell it how far along we are, so a
// whole well costs a handful of draw calls and no work per pebble.
// ─────────────────────────────────────────────────────────────────────────────

import { GRAVITY_WELL } from "../config/combatData";
import { Mesh, MeshBuilder, Vector3, type Scene } from "../core/babylon";
import { ShaderMaterial, VertexBuffer } from "../core/babylonModels";
import { LAYER, type WorldRays } from "../core/physics";
import { COMMON, cloudy, film } from "../look/skies";
import { ground } from "../real/body";
import { realLook } from "../real/look";

/** Seconds: how long it takes to open, to gather itself before the geyser, and how long that lasts. */
const OPENING = 0.3;
const GATHERING = 0.22;
const GEYSER = 0.65;
/** Ground this much higher or lower than the middle isn't part of the whirlpool. */
const STEP = 1.3;
const TWISTER = 4.2;
const COLUMN = 6.5;

const PASS = "varying vec3 vL; varying vec2 vUV; varying float vA;";
/** x: open 0..1 · y: how strong · z: seconds since the geyser, or -1 · w: seconds of its own */
const STATE = "uniform vec4 state; uniform vec3 dust;";

const PLAIN = `precision highp float; attribute vec3 position; attribute vec2 uv; attribute vec4 color; uniform mat4 world, viewProjection; ${PASS}
  void main() { vL = position; vUV = uv; vA = color.a; gl_Position = viewProjection * (world * vec4(position, 1.0)); }`;

/** The whirlpool. Its corners lie on the ground; uv is the place in it, from -1 to 1. */
const POOL = `${COMMON} ${PASS} ${STATE}
  void main() {
    float r = length(vUV), a = atan(vUV.y, vUV.x), open = max(state.x, 0.02), t = state.w;
    float R = r / open;
    float s = a + log(max(R, 0.015)) * 3.4 + t * 4.2;
    float n = 0.5 + 0.9 * fbm(vec3(cos(s) * 0.7, sin(s) * 0.7, R * 1.1)) + 0.35 * fbm(vec3(cos(s) * 0.25, sin(s) * 0.25, R * 5.0 - t * 0.2));
    float water = n * 0.78 + (0.5 + 0.5 * sin(s * 3.0)) * 0.26;
    float foam = smoothstep(0.42, 0.88, water);
    vec3 c = mix(vec3(0.016, 0.004, 0.06), vec3(0.24, 0.07, 0.78), foam);
    c += vec3(0.9, 0.62, 1.15) * pow(smoothstep(0.72, 1.12, water), 1.5) * 2.0;
    c = mix(c, vec3(0.0), smoothstep(0.17, 0.05, R));
    float rim = exp(-pow((R - 0.965) / 0.013, 2.0));
    float alpha = max(smoothstep(1.0, 0.55, R) * 0.96, rim) * state.y;
    c += vec3(0.8, 0.55, 1.0) * rim * 1.8;
    if (state.z >= 0.0) {
      float go = state.z / ${GEYSER.toFixed(2)}, front = 1.0 - pow(1.0 - go, 2.2);
      float wave = smoothstep(front - 0.34, front, r) * smoothstep(front + 0.03, front, r);
      alpha = max(alpha * (1.0 - go) * smoothstep(front, front - 0.5, r), wave * (1.0 - go) * 0.95);
      c = mix(c, vec3(0.85, 0.55, 1.3) * 1.5, clamp(wave, 0.0, 1.0));
    }
    gl_FragColor = develop(c, clamp(alpha, 0.0, 1.0) * vA);
  }`;

/** Where it would open. x: 1 when it can't go any farther. */
const OUTLINE = `${COMMON} ${PASS} ${STATE}
  void main() {
    float r = length(vUV), a = atan(vUV.y, vUV.x), t = state.w;
    float s = a + log(max(r, 0.03)) * 2.6 + t * 1.6;
    float arms = smoothstep(0.55, 1.0, 0.5 + 0.5 * sin(s * 3.0)) * smoothstep(1.0, 0.25, r) * smoothstep(0.02, 0.2, r);
    float rim = smoothstep(0.93, 0.955, r) * smoothstep(1.0, 0.985, r);
    float dashes = mix(1.0, step(0.36, fract(a * 5.0929 + t * 0.35)), state.x);
    vec3 c = mix(vec3(0.62, 0.34, 1.35), vec3(1.4, 0.75, 0.4), state.x);
    gl_FragColor = develop(c * (0.9 + rim * 1.3), (rim * dashes * 0.95 + arms * 0.34 + 0.10 * smoothstep(1.0, 0.9, r)) * vA);
  }`;

/** The twister. It leans and sways, more at the top. */
const SWAY = `precision highp float; attribute vec3 position; attribute vec2 uv; uniform mat4 world, viewProjection; ${STATE} ${PASS}
  void main() { vL = position; vUV = uv; vA = 1.0; float h = position.y / ${TWISTER.toFixed(1)}; vec3 p = position;
    float tight = mix(0.35, 1.0, state.x); p.xz *= tight; p.y *= state.x;
    p.xz += vec2(sin(state.w * 3.1 + h * 3.0), cos(state.w * 2.6 + h * 2.4)) * 0.32 * h * h;
    gl_Position = viewProjection * (world * vec4(p, 1.0)); }`;
const FUNNEL = `${COMMON} ${PASS} ${STATE}
  void main() {
    float a = atan(vL.z, vL.x), h = vL.y / ${TWISTER.toFixed(1)}, s = a - h * 7.0 + state.w * 7.0;
    float n = 0.5 + 1.1 * fbm(vec3(cos(s) * 0.85, sin(s) * 0.85, h * 0.35 - state.w * 0.25));
    float strands = smoothstep(0.48, 0.95, n);
    float fade = smoothstep(0.0, 0.08, h) * smoothstep(1.0, 0.4, h);
    vec3 c = mix(lin(dust) * 1.6, vec3(0.62, 0.30, 1.35), 0.6) * (0.45 + 1.9 * strands * strands);
    gl_FragColor = develop(c, strands * fade * state.y);
  }`;

const SHOOT = `precision highp float; attribute vec3 position; attribute vec2 uv; uniform mat4 world, viewProjection; ${STATE} ${PASS}
  void main() { vL = position; vUV = uv; vA = 1.0; vec3 p = position; float go = state.z / ${GEYSER.toFixed(2)};
    p.y *= 1.0 - pow(1.0 - min(go * 2.6, 1.0), 3.0); p.xz *= mix(1.0, 0.45, smoothstep(0.35, 1.0, go));
    gl_Position = viewProjection * (world * vec4(p, 1.0)); }`;
const GUSH = `${COMMON} ${PASS} ${STATE}
  void main() {
    float a = atan(vL.z, vL.x), h = vL.y / ${COLUMN.toFixed(1)}, go = state.z / ${GEYSER.toFixed(2)};
    float n = 0.5 + 1.1 * fbm(vec3(cos(a) * 1.3, sin(a) * 1.3, h * 0.22 - state.z * 0.9));
    float strands = smoothstep(0.30 + go * 0.4, 0.70 + go * 0.4, n);
    vec3 c = mix(vec3(0.26, 0.07, 0.95), vec3(1.25, 0.95, 1.5), smoothstep(0.50, 0.98, n)) * (0.7 + 1.0 * strands);
    gl_FragColor = develop(c, strands * 0.92 * smoothstep(1.0, 0.6, h) * (1.0 - smoothstep(0.45, 1.0, go)) * state.y);
  }`;

/** Pebbles, all in one mesh. uv: which way it starts, and when. color: how high, how fast. */
const SWEEP = `precision highp float; attribute vec3 position, normal; attribute vec2 uv; attribute vec4 color; uniform mat4 world, viewProjection; uniform float reach; ${STATE} ${PASS}
  void main() {
    float t = state.w, life = fract(uv.y + t * (0.45 + 0.3 * color.g)), R = mix(reach * 0.92, 0.5, pow(life, 1.4));
    float ang = uv.x * 6.2832 - log(R / reach) * 2.2 - t * 1.5, spin = uv.y * 40.0 + t * 7.0;
    vec3 at = vec3(cos(ang) * R, 0.08 + color.r * 2.6 * life * life, sin(ang) * R);
    float size = smoothstep(0.0, 0.12, life) * smoothstep(1.0, 0.9, life) * state.x;
    if (state.z >= 0.0) { float b = state.z, v = 3.0 + color.g * 8.0; at = vec3(cos(ang) * (0.8 + v * b), 0.4 + (4.0 + color.r * 8.0) * b - 9.0 * b * b, sin(ang) * (0.8 + v * b)); size = 1.0 - smoothstep(0.5, 1.0, b / ${GEYSER.toFixed(2)}); }
    float c = cos(spin), s = sin(spin); mat3 turn = mat3(c, s * 0.8, s * 0.6, -s, c * 0.8, c * 0.6, 0.0, -0.6, 0.8);
    vL = turn * normal; vUV = uv; vA = max(at.y, 0.0); gl_Position = viewProjection * (world * vec4(at + turn * position * size, 1.0)); }`;
const PEBBLE = `${COMMON} ${PASS} ${STATE}
  void main() { float day = 0.35 + 0.65 * max(dot(normalize(vL), vec3(0.4, 0.8, -0.45)), 0.0); vec3 c = lin(dust) * day * (2.0 + 1.4 * vUV.y) + vec3(0.30, 0.12, 0.65) * max(-vL.y, 0.0) * 0.8; gl_FragColor = develop(c, 1.0); }`;

type Kind = "pool" | "outline" | "funnel" | "gush" | "pebbles";
const RECIPES: Record<Kind, { vertex: string; fragment: string; solid?: boolean }> = {
  pool: { vertex: PLAIN, fragment: POOL },
  outline: { vertex: PLAIN, fragment: OUTLINE },
  funnel: { vertex: SWAY, fragment: FUNNEL },
  gush: { vertex: SHOOT, fragment: GUSH },
  pebbles: { vertex: SWEEP, fragment: PEBBLE, solid: true },
};

/** What the graphics card gets told about one mesh. */
interface State {
  open: number;
  strength: number;
  burst: number;
  time: number;
  reach: number;
}

/** Shapes and materials that all wells share. */
export class DrainKit {
  private materials = new Map<Kind, ShaderMaterial>();
  private outline: Mesh | null = null;
  private outlineState: State = { open: 0, strength: 1, burst: -1, time: 0, reach: 1 };
  private outlineAt = new Vector3(NaN, 0, 0);
  private outlineSize = 0;

  constructor(readonly scene: Scene, private readonly rays: WorldRays) {
    // Get the graphics card ready now, or the first well of the game would stutter.
    const probe = new Mesh("drain probe", scene);
    probe.setVerticesData(VertexBuffer.PositionKind, [0, 0, 0, 1, 0, 0, 0, 0, 1]);
    probe.setVerticesData(VertexBuffer.NormalKind, [0, 1, 0, 0, 1, 0, 0, 1, 0]);
    probe.setVerticesData(VertexBuffer.UVKind, [0, 0, 1, 0, 0, 1]);
    probe.setVerticesData(VertexBuffer.ColorKind, Array(12).fill(1));
    probe.setIndices([0, 1, 2]);
    probe.setEnabled(false);
    void Promise.all((Object.keys(RECIPES) as Kind[]).map((k) => this.material(k).forceCompilationAsync(probe).catch(() => {}))).then(() => probe.dispose());
  }

  material(kind: Kind): ShaderMaterial {
    const had = this.materials.get(kind);
    if (had) return had;
    const { vertex, fragment, solid } = RECIPES[kind];
    const m = new ShaderMaterial(`drain ${kind}`, this.scene, { vertexSource: vertex, fragmentSource: fragment }, {
      attributes: ["position", "normal", "uv", "color"], uniforms: ["world", "viewProjection", "film", "time", "state", "dust", "reach"], samplers: ["cloudy"], needAlphaBlending: !solid,
    });
    m.setTexture("cloudy", cloudy(this.scene));
    m.backFaceCulling = false;
    if (!solid) m.disableDepthWrite = true;
    if (kind === "pool" || kind === "outline") m.zOffset = -6;
    m.onBindObservable.add((mesh) => {
      const e = m.getEffect();
      const s = mesh.metadata?.drain as State | undefined;
      if (!e || !s) return;
      e.setFloat4("film", film.later ? 1 : 0, film.exposure, film.contrast, 0);
      e.setFloat4("state", s.open, s.strength, s.burst, s.time);
      e.setFloat("reach", s.reach);
      const { r, g, b } = this.scene.fogColor; // the dust of this place
      e.setFloat3("dust", 0.12 + r * 0.55, 0.09 + g * 0.45, 0.1 + b * 0.43);
    });
    this.materials.set(kind, m);
    return m;
  }

  /** @param order what lies on the ground is drawn first. Tall things are sorted by distance, like everything else */
  dress(m: Mesh, kind: Kind, state: State, order?: number): Mesh {
    m.material = this.material(kind);
    m.isPickable = false;
    m.alwaysSelectAsActiveMesh = true; // the card moves its corners: its real size is unknown here
    m.metadata = { dark: true, drain: state };
    if (order !== undefined) m.alphaIndex = order;
    return m;
  }

  /** A round cloth that lies on the ground, over steps and slopes. It has a hole wherever the ground drops away. */
  cloth(at: Vector3, radius: number, rings: number, around: number, had: Mesh | null = null): Mesh {
    const places: number[] = [], uvs: number[] = [], colors: number[] = [], corners: number[] = [], heights: number[] = [];
    /** @param inside the corner next to it, one step closer to the middle */
    const add = (x: number, z: number, inside: number) => {
      const from = new Vector3(at.x + x * radius, at.y + STEP + 0.6, at.z + z * radius);
      const hit = this.rays.cast(from, new Vector3(from.x, at.y - STEP - 0.3, from.z), LAYER.world);
      const isPart = hit !== null && Math.abs(hit.point.y - at.y) < STEP && hit.normal.y > 0.4;
      heights.push(isPart ? hit.point.y - at.y : heights[inside] ?? 0); // past an edge it fades out level
      // The lifelike street is uneven, and only the eye knows: physics thinks it's flat.
      const bump = isPart && Math.abs(hit.point.y) < 0.07 ? ground.height(from.x, from.z) + (realLook.on ? 0.05 : 0) : 0;
      places.push(x * radius, heights[heights.length - 1] + 0.05 + bump, z * radius);
      uvs.push(x, z);
      colors.push(1, 1, 1, isPart ? 1 : 0);
    };
    add(0, 0, -1);
    for (let i = 1; i <= rings; i++) for (let j = 0; j < around; j++) {
      const a = (j / around) * Math.PI * 2;
      add((Math.cos(a) * i) / rings, (Math.sin(a) * i) / rings, i === 1 ? 0 : 1 + (i - 2) * around + j);
    }
    // Stairs yes, walls no: a patch that would hang like a curtain is left out. Above and below it, the water goes on.
    const steepest = 0.25 + (radius / rings) * 0.55;
    const patch = (...c: [number, number, number]) => {
      const [p, q, r] = c.map((i) => heights[i]);
      if (Math.max(p, q, r) - Math.min(p, q, r) < steepest) corners.push(...c);
    };
    for (let j = 0; j < around; j++) {
      const next = (j + 1) % around;
      patch(0, 1 + j, 1 + next);
      for (let i = 1; i < rings; i++) {
        const [a, b] = [1 + (i - 1) * around, 1 + i * around];
        patch(a + j, b + j, b + next);
        patch(a + j, b + next, a + next);
      }
    }
    if (had) {
      had.updateVerticesData(VertexBuffer.PositionKind, places);
      had.updateVerticesData(VertexBuffer.ColorKind, colors);
      had.setIndices(corners, null, true);
      return had;
    }
    const m = new Mesh("drain cloth", this.scene);
    m.setVerticesData(VertexBuffer.PositionKind, places, true);
    m.setVerticesData(VertexBuffer.UVKind, uvs);
    m.setVerticesData(VertexBuffer.ColorKind, colors, true);
    m.setIndices(corners, null, true);
    return m;
  }

  /** The outline while choosing a spot. Null: put it away. */
  showOutline(at: Vector3 | null, size: number, isLimited: boolean, dt: number): void {
    this.outline?.setEnabled(at !== null);
    if (!at) return;
    const radius = GRAVITY_WELL.radius * size;
    this.outlineState.open = isLimited ? 1 : 0;
    this.outlineState.time += dt;
    if (this.outline && size === this.outlineSize && Vector3.DistanceSquared(at, this.outlineAt) < 1e-6) return;
    this.outline = this.cloth(at, radius, 7, 40, this.outline);
    if (!this.outline.material) this.dress(this.outline, "outline", this.outlineState, 1);
    this.outline.position.copyFrom(at);
    this.outlineAt.copyFrom(at);
    this.outlineSize = size;
  }
}

/** One well: from the hand to the last drop of the geyser. */
export class Drain {
  private meshes: Mesh[] = [];
  private seed: Mesh | null;
  private gush: Mesh[] = [];
  private readonly state: State;
  private age = 0;

  /** @param ground the middle, on the floor @param from the hand, or null if it's already there */
  constructor(private readonly kit: DrainKit, private readonly ground: Vector3, private readonly from: Vector3 | null, private readonly size: number, glow: (m: Mesh) => void) {
    this.state = { open: 0, strength: 1, burst: -1, time: Math.random() * 10, reach: GRAVITY_WELL.radius * size };
    this.seed = from && MeshBuilder.CreateSphere("drain seed", { diameter: 0.28, segments: 10 }, kit.scene);
    if (this.seed && from) {
      glow(this.seed);
      this.seed.isPickable = false;
      this.seed.position.copyFrom(from);
    }
  }

  /** Every drawn frame. @param open seconds since it opened; negative while it's still flying */
  update(dt: number, open: number): void {
    this.age += dt;
    this.state.time += dt;
    if (this.seed && this.from) {
      const t = Math.min(1, 1 + open / GRAVITY_WELL.flightTime);
      Vector3.LerpToRef(this.from, this.ground, t, this.seed.position);
      this.seed.position.y += Math.sin(t * Math.PI) * 1.1;
    }
    if (open < 0) return;
    if (this.meshes.length === 0) this.spread();
    this.seed?.dispose();
    this.seed = null;
    const left = GRAVITY_WELL.duration - open;
    const grown = 1 - Math.pow(1 - Math.min(1, open / OPENING), 3);
    this.state.open = grown * (0.72 + 0.28 * Math.min(1, Math.max(0, left) / GATHERING)); // a breath in before the geyser
  }

  /** The end. From here on it runs by itself. @returns whether there's something left to see */
  fade(dt: number): boolean {
    this.state.burst = Math.max(0, this.state.burst) + dt;
    this.state.time += dt;
    this.state.open = 1;
    return this.state.burst < GEYSER;
  }

  burst(withColumn: boolean): void {
    if (this.meshes.length === 0) this.spread();
    this.state.burst = 0;
    this.meshes.filter((m) => m.name === "twister").forEach((m) => m.dispose());
    if (!withColumn) return;
    const line = [...Array(25).keys()].map((i) => {
      const h = i / 24;
      return new Vector3(0.55 + 0.12 * Math.sin(h * 5) + 1.5 * Math.pow(h, 5) + 0.6 * Math.pow(1 - h, 6), h * COLUMN, 0);
    });
    [1, 0.62, 1.4].forEach((wide) => this.gush.push(this.lathe("geyser", line, wide * Math.sqrt(this.size), "gush")));
  }

  dispose(): void {
    for (const m of [this.seed, ...this.meshes, ...this.gush]) m?.dispose();
  }

  private spread(): void {
    const { kit, ground, state } = this;
    const pool = kit.dress(kit.cloth(ground, GRAVITY_WELL.radius * this.size, 9, 48), "pool", state, 2);
    pool.position.copyFrom(ground);
    const line = [...Array(25).keys()].map((i) => new Vector3(0.22 + 1.7 * Math.pow(i / 24, 1.9), (i / 24) * TWISTER, 0));
    this.meshes = [pool, this.pebbles(), ...[0.7, 1, 1.3].map((wide) => this.lathe("twister", line, wide, "funnel"))];
  }

  private lathe(name: string, shape: Vector3[], wide: number, kind: Kind): Mesh {
    const m = MeshBuilder.CreateLathe(name, { shape: shape.map((p) => new Vector3(p.x * wide, p.y, 0)), tessellation: 40 }, this.kit.scene);
    m.position.copyFrom(this.ground);
    return this.kit.dress(m, kind, this.state);
  }

  private pebbles(): Mesh {
    const one = MeshBuilder.CreatePolyhedron("pebble", { type: 2, size: 0.5 }, this.kit.scene);
    const shape = one.getVerticesData(VertexBuffer.PositionKind) as ArrayLike<number>;
    const normals = one.getVerticesData(VertexBuffer.NormalKind) as ArrayLike<number>;
    const corners = one.getIndices() as ArrayLike<number>;
    one.dispose();
    const n = shape.length / 3;
    const P: number[] = [], N: number[] = [], U: number[] = [], C: number[] = [], I: number[] = [];
    for (let k = 0; k < 70; k++) {
      const size = 0.05 + 0.15 * Math.random() ** 2;
      const [way, when, high, fast] = [Math.random(), Math.random(), Math.random(), Math.random()];
      for (let i = 0; i < n; i++) {
        P.push(shape[i * 3] * size, shape[i * 3 + 1] * size, shape[i * 3 + 2] * size);
        N.push(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]);
        U.push(way, when);
        C.push(high, fast, 0, 1);
      }
      for (let i = 0; i < corners.length; i++) I.push(corners[i] + k * n);
    }
    const m = new Mesh("pebbles", this.kit.scene);
    m.setVerticesData(VertexBuffer.PositionKind, P);
    m.setVerticesData(VertexBuffer.NormalKind, N);
    m.setVerticesData(VertexBuffer.UVKind, U);
    m.setVerticesData(VertexBuffer.ColorKind, C);
    m.setIndices(I);
    m.position.copyFrom(this.ground);
    return this.kit.dress(m, "pebbles", this.state);
  }
}
