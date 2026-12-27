// ─────────────────────────────────────────────────────────────────────────────
// BUILT — draws buildings made by scripts/buildings/: scanned planks, iron and furniture.
//
// Two tricks make a whole furnished saloon as cheap as one wall:
//   1. Every surface and every object's picture is a layer in one stack of pictures. So one
//      material draws all of it, in one go.
//   2. The light is worked out beforehand, twice: how much sky reaches each spot, and how much
//      lamplight. The game mixes the two by the hour. The sun itself is real: it moves, and
//      falls in through the windows.
// ─────────────────────────────────────────────────────────────────────────────

import { Color3, DynamicTexture, Mesh, Texture, TransformNode, Vector3, type HemisphericLight, type Scene } from "../core/babylon";
import { MaterialPluginBase, PBRMaterial, RawTexture2DArray, VertexBuffer, type MaterialDefines, type UniformBuffer } from "../core/babylonModels";
import { unpack } from "../core/packed";

const files = import.meta.glob(["../assets/town/*.webp", "../assets/town/*.bin"], { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const url = (name: string): string | undefined => files[`../assets/town/${name}`];

/** What the pictures share. Loaded once, for all buildings. */
interface Stack { color: RawTexture2DArray; relief: RawTexture2DArray; size: number }
let stack: Promise<Stack> | null = null;
const LAYERS = Object.keys(files).filter((f) => /\/col-\d+\.webp$/.test(f)).length;

async function loadStack(scene: Scene, size: number): Promise<Stack> {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
  const read = async (name: string): Promise<Uint8ClampedArray | null> => {
    const at = url(name);
    if (!at) return null;
    const image = new Image();
    image.src = at;
    await image.decode();
    ctx.drawImage(image, 0, 0, size, size);
    return ctx.getImageData(0, 0, size, size).data;
  };
  const each = size * size * 4;
  const [color, relief] = [new Uint8Array(each * LAYERS), new Uint8Array(each * LAYERS)];
  for (let i = 0; i < LAYERS; i++) {
    const n = String(i).padStart(2, "0");
    color.set((await read(`col-${n}.webp`)) as Uint8ClampedArray, i * each);
    relief.set((await read(`nrm-${n}.webp`)) as Uint8ClampedArray, i * each);
    const metal = await read(`met-${n}.webp`);
    for (let p = 3; p < each; p += 4) relief[i * each + p] = metal ? metal[p - 3] : 0;
  }
  const make = (data: Uint8Array) => {
    const t = new RawTexture2DArray(data, size, size, LAYERS, 5, scene, true, false, 3);
    t.wrapU = t.wrapV = 1;
    t.anisotropicFilteringLevel = size > 600 ? 8 : 2;
    return t;
  };
  return { color: make(color), relief: make(relief), size };
}

/** How bright things are, right now. Shared by all parts of a building. */
export interface Glow {
  /** Lamplight: 0 = off. */
  lamps: number;
  /** What comes in from the sky, times this. */
  sky: number;
  /** Sunlight that bounced in. */
  bounce: Color3;
}

class BuiltPlugin extends MaterialPluginBase {
  constructor(material: PBRMaterial, private readonly stack: Stack, private readonly spots: { lamps: Texture; sky: Texture } | null, private readonly glow: Glow, private readonly skyLight: HemisphericLight, private readonly tint: () => number) {
    super(material, "Built", 160, { BUILT: true, BUILT_MAPPED: false });
    this._enable(true);
  }
  override prepareDefines(defines: MaterialDefines): void {
    (defines as unknown as Record<string, boolean>).BUILT_MAPPED = this.spots !== null;
  }
  override getClassName(): string {
    return "BuiltPlugin";
  }
  override isReadyForSubMesh(): boolean {
    return this.stack.color.isReady() && this.stack.relief.isReady() && (!this.spots || (this.spots.lamps.isReady() && this.spots.sky.isReady()));
  }
  override getSamplers(s: string[]): void {
    s.push("builtColor", "builtRelief", "builtLamps", "builtSky");
  }
  override getAttributes(a: string[]): void {
    a.push("builtAt", "builtLit", "builtCode");
  }
  override getActiveTextures(): void { /* shared with other buildings */ }
  override getUniforms(): { ubo: { name: string; size: number; type: string }[]; fragment: string } {
    return {
      ubo: [{ name: "builtUp", size: 4, type: "vec4" }, { name: "builtDown", size: 4, type: "vec4" }, { name: "builtMore", size: 4, type: "vec4" }],
      fragment: "uniform vec4 builtUp;\nuniform vec4 builtDown;\nuniform vec4 builtMore;\n",
    };
  }
  override bindForSubMesh(ubo: UniformBuffer): void {
    const { glow, skyLight: s, spots } = this;
    const k = s.intensity * glow.sky;
    ubo.updateFloat4("builtUp", s.diffuse.r * k + glow.bounce.r, s.diffuse.g * k + glow.bounce.g, s.diffuse.b * k + glow.bounce.b, glow.lamps);
    ubo.updateFloat4("builtDown", s.groundColor.r * k + glow.bounce.r, s.groundColor.g * k + glow.bounce.g, s.groundColor.b * k + glow.bounce.b, 0);
    ubo.updateFloat4("builtMore", this.tint(), 0, 0, 0);
    ubo.setTexture("builtColor", this.stack.color);
    ubo.setTexture("builtRelief", this.stack.relief);
    if (spots) {
      ubo.setTexture("builtLamps", spots.lamps);
      ubo.setTexture("builtSky", spots.sky);
    }
  }
  override getCustomCode(shader: string): Record<string, string> | null {
    if (shader === "vertex")
      return {
        CUSTOM_VERTEX_DEFINITIONS: "attribute vec4 builtAt;\nattribute vec4 builtLit;\nattribute float builtCode;\nvarying vec4 vBuiltAt;\nvarying vec4 vBuiltLit;\nvarying float vBuiltCode;\nvarying vec3 vBuiltP;\n",
        CUSTOM_VERTEX_MAIN_END: "vBuiltAt = builtAt; vBuiltLit = builtLit; vBuiltCode = builtCode; vBuiltP = vPositionW;\n",
      };
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `varying vec4 vBuiltAt; varying vec4 vBuiltLit; varying float vBuiltCode; varying vec3 vBuiltP;
        uniform highp sampler2DArray builtColor; uniform highp sampler2DArray builtRelief;
        #ifdef BUILT_MAPPED
          uniform sampler2D builtLamps; uniform sampler2D builtSky;
        #endif
        vec3 builtBase; vec4 builtFacts; vec4 builtL; float builtShines;`,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `{
        float code = floor(vBuiltCode + 0.5); builtShines = floor(code / 32.0); float layer = code - builtShines * 32.0;
        vec2 uv = vBuiltAt.xy;
        builtBase = texture(builtColor, vec3(uv, layer)).rgb; builtBase = pow(builtBase, vec3(2.2));
        float gray = dot(builtBase, vec3(0.3, 0.59, 0.11)); builtBase = max(mix(vec3(gray), builtBase, builtMore.x), 0.0);
        builtFacts = texture(builtRelief, vec3(uv, layer));
        #ifdef BUILT_MAPPED
          builtL = vec4(texture2D(builtLamps, vBuiltAt.zw).rgb, texture2D(builtSky, vBuiltAt.zw).r);
        #else
          builtL = vBuiltLit;
        #endif
        builtL *= builtL; builtL.rgb *= 4.0;
        vec2 lean = builtFacts.rg * 2.0 - 1.0;
        vec3 dx = dFdx(vBuiltP), dy = dFdy(vBuiltP); vec2 ux = dFdx(uv), uy = dFdy(uv);
        vec3 a = cross(dy, normalW), b = cross(normalW, dx);
        vec3 t = a * ux.x + b * uy.x, s = a * ux.y + b * uy.y;
        float m = inversesqrt(max(max(dot(t, t), dot(s, s)), 1e-20));
        normalW = normalize(normalW + (t * lean.x - s * lean.y) * m);
        surfaceAlbedo = builtBase;
      }`,
      CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS: "metallicRoughness = vec2(builtFacts.a, clamp(builtFacts.b, 0.26, 1.0));\n",
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `{
        vec3 around = mix(builtDown.rgb, builtUp.rgb, normalW.y * 0.5 + 0.5) * builtL.a;
        vec3 lamps = builtL.rgb * builtUp.w;
        finalDiffuse += builtBase * ((1.0 - builtFacts.a) + 0.5 * builtFacts.a) * (around + lamps);
        #ifdef REFLECTION
          float seen = clamp(builtL.a * 1.1 + dot(lamps, vec3(0.2)), 0.0, 1.0);
          finalRadianceScaled *= mix(vec3(1.0), vec3(1.0, 0.72, 0.5), clamp(dot(lamps, vec3(0.6)) - builtL.a, 0.0, 1.0)) * seen;
        #endif
        // 1 to 4: a picture that shines, like a screen. 5 and up: a lamp
        finalEmissive += builtShines > 4.5 ? vec3(1.0, 0.74, 0.44) * (builtShines - 4.0) * 1.5 * max(builtUp.w, 0.12) * (0.35 + dot(builtBase, vec3(0.6))) : builtBase * builtShines * 1.3;
      }`,
    };
  }
}

interface Shape { name: string; corners: number; indices: number; wide: boolean; most: number; at: [number, number, number]; mapped: boolean }

/** One building's meshes, by the names its script gave them. */
export interface Built { parts: Map<string, Mesh>; glow: { inside: Glow; outside: Glow }; root: TransformNode }

/** @param inside which parts are indoors: their lamps burn all day, and the sky only reaches them through windows */
export async function loadBuilt(scene: Scene, name: string, at: Vector3, inside: (part: string) => boolean, isLight: boolean, tint: () => number): Promise<Built> {
  const [pictures, packed] = await Promise.all([(stack ??= loadStack(scene, isLight ? 512 : 1024)), unpack(url(`${name}.bin`) as string)]);
  const picture = (file: string) => new Promise<Texture>((done, fail) => {
    const t = new Texture(url(file) as string, scene, { invertY: false, samplingMode: 3, onLoad: () => done(t), onError: (m) => fail(new Error(m)) });
    t.gammaSpace = false;
    t.wrapU = t.wrapV = 0;
  });
  const [lamps, sky] = await Promise.all([picture(`${name}-lamps.webp`), picture(`${name}-sky.webp`)]);
  const skyLight = scene.getLightByName("skyLight") as HemisphericLight;
  const glow = { inside: { lamps: 1, sky: 1, bounce: Color3.Black() }, outside: { lamps: 0, sky: 1, bounce: Color3.Black() } };
  const root = new TransformNode(`built ${name}`, scene);
  root.position.copyFrom(at);
  const material = (isIn: boolean, mapped: boolean) => {
    const m = new PBRMaterial(`built ${name} ${isIn ? "in" : "out"}${mapped ? " mapped" : ""}`, scene);
    m.metallic = 0;
    m.roughness = 1;
    m.maxSimultaneousLights = 1; // only the sun
    m.specularIntensity = 0.45;
    new BuiltPlugin(m, pictures, mapped ? { lamps, sky } : null, isIn ? glow.inside : glow.outside, skyLight, tint);
    return m;
  };
  const materials = new Map<string, PBRMaterial>();
  const of = (isIn: boolean, mapped: boolean) => {
    const key = `${isIn} ${mapped}`;
    return materials.get(key) ?? (materials.set(key, material(isIn, mapped)).get(key) as PBRMaterial);
  };
  const panes = new PBRMaterial(`built ${name} glass`, scene);
  panes.albedoColor = new Color3(0.02, 0.025, 0.025);
  panes.metallic = 0;
  panes.roughness = 0.07;
  panes.alpha = 0.16;
  panes.backFaceCulling = false;
  panes.maxSimultaneousLights = 1;

  const size = new DataView(packed).getUint32(0, true);
  const shapes = JSON.parse(new TextDecoder().decode(new Uint8Array(packed, 4, size))) as Shape[];
  let from = 4 + size;
  const take = <T>(read: (from: number) => T, length: number): T => {
    const out = read(from);
    from += Math.ceil(length / 4) * 4;
    return out;
  };
  const parts = new Map<string, Mesh>();
  for (const p of shapes) {
    const n = p.corners;
    const positions = Float32Array.from(take((o) => new Int16Array(packed, o, n * 3), n * 6), (v) => v / 2000);
    const normals = Float32Array.from(take((o) => new Int8Array(packed, o, n * 3), n * 3), (v) => v / 127);
    const uv = take((o) => new Int16Array(packed, o, n * 2), n * 4);
    const codes = Float32Array.from(take((o) => new Uint8Array(packed, o, n), n));
    const lit = Float32Array.from(take((o) => new Uint8Array(packed, o, n * 4), n * 4), (v) => v / 255);
    const spots = take((o) => new Uint16Array(packed, o, n * 2), n * 4);
    const indices = take((o) => (p.wide ? new Uint32Array(packed, o, p.indices) : new Uint16Array(packed, o, p.indices)), p.indices * (p.wide ? 4 : 2));
    const where = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) where.set([(uv[i * 2] / 32767) * p.most, (uv[i * 2 + 1] / 32767) * p.most, spots[i * 2] / 65535, spots[i * 2 + 1] / 65535], i * 4);
    const m = new Mesh(`built ${name} ${p.name}`, scene);
    m.setVerticesData(VertexBuffer.PositionKind, positions);
    m.setVerticesData(VertexBuffer.NormalKind, normals);
    m.setVerticesData("builtAt", where, false, 4);
    m.setVerticesData("builtLit", lit, false, 4);
    m.setVerticesData("builtCode", codes, false, 1);
    m.setIndices(indices);
    m.parent = root;
    m.position.set(...p.at);
    m.isPickable = false;
    m.receiveShadows = true;
    m.material = p.name.startsWith("glass") ? panes : of(inside(p.name), p.mapped);
    m.metadata = { dark: true };
    parts.set(p.name, m);
  }
  return { parts, glow, root };
}

/** A soft dark spot, for under people where no sun reaches. */
export function makeSpot(scene: Scene): DynamicTexture {
  const t = new DynamicTexture("spot", 64, scene, true);
  const ctx = t.getContext() as CanvasRenderingContext2D;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.5, "rgba(255,255,255,0.45)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  t.update();
  t.hasAlpha = true;
  return t;
}
