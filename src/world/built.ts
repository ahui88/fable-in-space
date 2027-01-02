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

import { Color3, DynamicTexture, Mesh, type Texture, TransformNode, Vector3, type HemisphericLight, type Scene } from "../core/babylon";
import { PaintedTexture } from "../look/painted";
import { type BaseTexture, MaterialPluginBase, PBRMaterial, RawTexture2DArray, VertexBuffer, type MaterialDefines, type UniformBuffer } from "../core/babylonModels";
import { dataUrlBytes } from "../core/dataUrl";
import { unpack } from "../core/packed";
import { afterReset, kindFor, showStack, smallTexture, squeeze, TURN, type Packed } from "../look/squeeze/squeeze";

/** Every planet has its own stack of pictures. */
export type BuiltSet = "town" | "casino" | "campus";
const FILES: Record<BuiltSet, Record<string, string>> = {
  town: import.meta.glob(["../assets/town/*.webp", "../assets/town/*.bin"], { eager: true, query: "?url", import: "default" }) as Record<string, string>,
  casino: import.meta.glob(["../assets/casino/*.webp", "../assets/casino/*.bin"], { eager: true, query: "?url", import: "default" }) as Record<string, string>,
  campus: import.meta.glob(["../assets/campus/*.webp", "../assets/campus/*.bin"], { eager: true, query: "?url", import: "default" }) as Record<string, string>,
};
const url = (set: BuiltSet, name: string): string | undefined => FILES[set][`../assets/${set}/${name}`];

/**
 * What the pictures share. Loaded once, for all buildings of a place. Relief comes in two sizes: walls need it
 * sharp, small things don't. `where` says for each layer: its place in the big stack, or 100 + its place in the small one.
 */
interface Stack { set: BuiltSet; layers: number; where: string; color: RawTexture2DArray; relief: RawTexture2DArray; small: RawTexture2DArray }
const stacks = new Map<BuiltSet, Promise<Stack>>();
/** The one a material is being made for. Out here, because a material asks for its shader before its plugin is done being made. */
let making: Stack | null = null;

/** Packed, if the graphics card knows how. Otherwise the way it always was. */
async function loadStack(scene: Scene, set: BuiltSet, size: number): Promise<Stack> {
  const layers = Object.keys(FILES[set]).filter((f) => /\/col-\d+\.webp$/.test(f)).length;
  const names = Array.from({ length: layers }, (_, i) => String(i).padStart(2, "0"));
  const fetchAll = async (kind: string): Promise<(Blob | null)[]> => Promise.all(names.map(async (n) => {
    const at = url(set, `${kind}-${n}.webp`);
    if (!at) return null;
    const bytes = dataUrlBytes(at);
    if (bytes) return new Blob([bytes as BlobPart], { type: "image/webp" });
    const answer = await fetch(at);
    if (!answer.ok) throw new Error(`${kind}-${n} didn't load`);
    return answer.blob();
  }));
  const [colors, reliefs, metals] = await Promise.all([fetchAll("col"), fetchAll("nrm"), fetchAll("met")]);
  const wide = await Promise.all(reliefs.map((f) => webpWidth(f as Blob)));
  const isSmall = (i: number) => size < 600 || wide[i] < 600;
  const order = names.map((_, i) => i);
  const [big, small] = [order.filter((i) => !isSmall(i)), order.filter(isSmall)];
  const where = order.map((i) => (isSmall(i) ? 100 + small.indexOf(i) : big.indexOf(i)).toFixed(1)).join(", ");

  const dress = (t: RawTexture2DArray) => {
    t.wrapU = t.wrapV = 1;
    t.anisotropicFilteringLevel = size > 600 ? 8 : 2;
    return t;
  };
  const plainly = async (of: number[], to: number, isRelief: boolean): Promise<RawTexture2DArray> => {
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
    c.width = c.height = to;
    const read = async (file: Blob): Promise<Uint8ClampedArray> => {
      const image = await createImageBitmap(file); // one at a time: all of them unpacked are a few hundred MB
      ctx.drawImage(image, 0, 0, to, to);
      image.close();
      return ctx.getImageData(0, 0, to, to).data;
    };
    const each = to * to * 4;
    const data = new Uint8Array(each * Math.max(1, of.length));
    for (const [k, i] of of.entries()) {
      const one = await read((isRelief ? reliefs : colors)[i] as Blob);
      if (isRelief) {
        const metal = metals[i] ? await read(metals[i]) : null;
        for (let p = 3; p < one.length; p += 4) one[p] = metal ? metal[p - 3] : 0;
      }
      data.set(one, k * each);
    }
    return dress(new RawTexture2DArray(data, to, to, data.length / each, 5, scene, true, false, 3));
  };
  const stackOf = async (of: number[], to: number, isRelief: boolean): Promise<RawTexture2DArray> => {
    const kind = kindFor(scene.getEngine());
    const pack = async (): Promise<Packed[] | null> => {
      const l = await Promise.all(of.map((i) => squeeze(kind, { file: (isRelief ? reliefs : colors)[i] as Blob, size: to, metal: isRelief ? metals[i] : null, zeroAlpha: isRelief && !metals[i], turn: TURN.place })));
      return l.length > 0 && l.every((x): x is Packed => x?.wide === to) ? l : null;
    };
    const layers = kind && (await pack());
    if (!layers) return plainly(of, to, isRelief);
    const t = dress(new RawTexture2DArray(new Uint8Array(4), 1, 1, 1, 5, scene, false, false, 3));
    showStack(t, layers, scene);
    afterReset(scene, () => void pack().then((l) => l && showStack(t, l, scene)));
    return t;
  };
  const [color, few, much] = await Promise.all([stackOf(order, size, false), stackOf(small, 512, true), big.length > 0 ? stackOf(big, 1024, true) : null]);
  return { set, layers, where, color, relief: much ?? few, small: few };
}

/** How wide a picture is, from the first bytes of its file. */
async function webpWidth(file: Blob): Promise<number> {
  const b = new DataView(await file.slice(0, 32).arrayBuffer());
  const kind = String.fromCharCode(...[12, 13, 14, 15].map((i) => b.getUint8(i)));
  if (kind === "VP8 ") return b.getUint16(26, true) & 0x3fff;
  if (kind === "VP8L") return (b.getUint16(21, true) & 0x3fff) + 1;
  return (b.getUint8(24) | (b.getUint8(25) << 8) | (b.getUint8(26) << 16)) + 1;
}

/** A floor you could see your face in. */
export interface Shine {
  mirror: BaseTexture;
  /** 0: off. */
  strength: number;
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
  constructor(material: PBRMaterial, private readonly stack: Stack, private readonly spots: { lamps: Texture; sky: Texture } | null, private readonly glow: Glow, private readonly skyLight: HemisphericLight, private readonly tint: () => number, private readonly lamp: readonly [number, number, number], private readonly shine: Shine | null = null) {
    super(material, "Built", 160, { BUILT: true, BUILT_MAPPED: false, BUILT_MIRROR: false });
    this._enable(true);
  }
  override prepareDefines(defines: MaterialDefines): void {
    (defines as unknown as Record<string, boolean>).BUILT_MAPPED = this.spots !== null;
    (defines as unknown as Record<string, boolean>).BUILT_MIRROR = this.shine !== null;
  }
  override getClassName(): string {
    return `BuiltPlugin ${(this.stack ?? making)?.set}`; // materials with the same kind of plugin share their shader
  }
  override isReadyForSubMesh(): boolean {
    return this.stack.color.isReady() && this.stack.relief.isReady() && this.stack.small.isReady() && (!this.spots || (this.spots.lamps.isReady() && this.spots.sky.isReady()));
  }
  override getSamplers(s: string[]): void {
    s.push("builtColor", "builtRelief", "builtSmall", "builtLamps", "builtSky", "builtMirror");
  }
  override getAttributes(a: string[]): void {
    a.push("builtAt", "builtLit", "builtCode");
  }
  override getActiveTextures(): void { /* shared with other buildings */ }
  override getUniforms(): { ubo: { name: string; size: number; type: string }[]; fragment: string } {
    return {
      ubo: [{ name: "builtUp", size: 4, type: "vec4" }, { name: "builtDown", size: 4, type: "vec4" }, { name: "builtMore", size: 4, type: "vec4" }, { name: "builtView", size: 4, type: "vec4" }],
      fragment: "uniform vec4 builtUp;\nuniform vec4 builtDown;\nuniform vec4 builtMore;\nuniform vec4 builtView;\n",
    };
  }
  override bindForSubMesh(ubo: UniformBuffer): void {
    const { glow, skyLight: s, spots } = this;
    const k = s.intensity * glow.sky;
    ubo.updateFloat4("builtUp", s.diffuse.r * k + glow.bounce.r, s.diffuse.g * k + glow.bounce.g, s.diffuse.b * k + glow.bounce.b, glow.lamps);
    ubo.updateFloat4("builtDown", s.groundColor.r * k + glow.bounce.r, s.groundColor.g * k + glow.bounce.g, s.groundColor.b * k + glow.bounce.b, 0);
    ubo.updateFloat4("builtMore", this.tint(), ...this.lamp);
    if (this.shine) {
      const e = this._material.getScene().getEngine();
      ubo.updateFloat4("builtView", 1 / e.getRenderWidth(), 1 / e.getRenderHeight(), this.shine.strength, 0);
      ubo.setTexture("builtMirror", this.shine.mirror);
    }
    ubo.setTexture("builtColor", this.stack.color);
    ubo.setTexture("builtRelief", this.stack.relief);
    ubo.setTexture("builtSmall", this.stack.small);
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
    const { layers, where } = (this.stack ?? making) as Stack;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `varying vec4 vBuiltAt; varying vec4 vBuiltLit; varying float vBuiltCode; varying vec3 vBuiltP;
        uniform highp sampler2DArray builtColor; uniform highp sampler2DArray builtRelief; uniform highp sampler2DArray builtSmall;
        const float builtWhere[${layers}] = float[${layers}](${where});
        #ifdef BUILT_MIRROR
          uniform sampler2D builtMirror;
        #endif
        #ifdef BUILT_MAPPED
          uniform sampler2D builtLamps; uniform sampler2D builtSky;
        #endif
        vec3 builtBase; vec4 builtFacts; vec4 builtL; float builtShines;`,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `{
        float code = floor(vBuiltCode + 0.5); builtShines = floor(code / 64.0); float layer = code - builtShines * 64.0;
        vec2 uv = vBuiltAt.xy;
        builtBase = texture(builtColor, vec3(uv, layer)).rgb; builtBase = pow(builtBase, vec3(2.2));
        float gray = dot(builtBase, vec3(0.3, 0.59, 0.11)); builtBase = max(mix(vec3(gray), builtBase, builtMore.x), 0.0);
        vec2 gx = dFdx(uv), gy = dFdy(uv); float place = builtWhere[int(layer)];
        builtFacts = place > 99.5 ? textureGrad(builtSmall, vec3(uv, place - 100.0), gx, gy) : textureGrad(builtRelief, vec3(uv, place), gx, gy);
        #ifdef BUILT_MAPPED
          builtL = vec4(texture2D(builtLamps, vBuiltAt.zw).rgb, texture2D(builtSky, vBuiltAt.zw).r);
        #else
          builtL = vBuiltLit;
        #endif
        builtL *= builtL; builtL.rgb *= 4.0;
        vec2 lean = builtFacts.rg * 2.0 - 1.0;
        vec3 dx = dFdx(vBuiltP), dy = dFdy(vBuiltP); vec2 ux = gx, uy = gy;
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
        #ifdef BUILT_MIRROR
          // What the floor mirrors: sharp on polished stone, blurred between the little stones, weaker where you look straight down
          float polish = 1.0 - smoothstep(0.12, 0.75, builtFacts.b);
          vec2 seenAt = gl_FragCoord.xy * builtView.xy + normalW.xz * 0.045;
          vec3 mirrored = textureLod(builtMirror, clamp(seenAt, 0.002, 0.998), 0.8 + builtFacts.b * 5.0).rgb;
          float edge = pow(1.0 - clamp(dot(normalize(vBuiltP - vEyePosition.xyz) * -1.0, normalW), 0.0, 1.0), 4.0);
          float worn = 0.72 + 0.28 * sin(vBuiltP.x * 1.3 + sin(vBuiltP.z * 0.9) * 1.7) * sin(vBuiltP.z * 1.1 + sin(vBuiltP.x * 0.7) * 1.9);
          finalRadianceScaled *= 1.0 - min(1.0, builtView.z);
          finalRadianceScaled += mirrored * (0.15 + 0.80 * edge) * polish * worn * builtView.z;
        #endif
        // 1 to 4: a picture that shines, like a screen. 5 and up: a lamp
        finalEmissive += builtShines > 4.5 ? builtMore.yzw * (builtShines - 4.0) * 1.5 * max(builtUp.w, 0.12) * (0.35 + dot(builtBase, vec3(0.6))) : builtBase * builtShines * 1.3;
      }`,
    };
  }
}

interface Shape { name: string; corners: number; indices: number; wide: boolean; most: number; at: [number, number, number]; mapped: boolean; /** Steps in a meter: fewer for something big. */ unit?: number }

/** One building's meshes, by the names its script gave them. */
export interface Built { parts: Map<string, Mesh>; glow: { inside: Glow; outside: Glow }; root: TransformNode }

function remember(set: BuiltSet, s: Promise<Stack>): Promise<Stack> {
  stacks.set(set, s);
  return s;
}

/** For more than a house. */
export interface More {
  set?: BuiltSet;
  /** Leaves and cloth: seen from both sides. */
  isThin?: (part: string) => boolean;
  /** Lamps with a glow around them. */
  isLamp?: (part: string) => boolean;
  /** Floors that mirror. */
  shine?: Shine;
}

/** @param lamp the color of its lamps
 *  @param inside which parts are indoors: their lamps burn all day, and the sky only reaches them through windows */
export async function loadBuilt(scene: Scene, name: string, at: Vector3, lamp: readonly [number, number, number], inside: (part: string) => boolean, isLight: boolean, tint: () => number, more: More = {}): Promise<Built> {
  const { set = "town" } = more;
  const picture = (file: string) => new Promise<Texture>((done, fail) => {
    const t = smallTexture(url(set, file) as string, scene, { flip: false, onLoad: () => done(t), onError: (m) => fail(new Error(m)) });
    t.gammaSpace = false;
    t.wrapU = t.wrapV = 0;
  });
  const [pictures, packed, lamps, sky] = await Promise.all([stacks.get(set) ?? remember(set, loadStack(scene, set, isLight ? 512 : 1024)), unpack(url(set, `${name}.bin`) as string), picture(`${name}-lamps.webp`), picture(`${name}-sky.webp`)]);
  const skyLight = scene.getLightByName("skyLight") as HemisphericLight;
  const glow = { inside: { lamps: 1, sky: 1, bounce: Color3.Black() }, outside: { lamps: 0, sky: 1, bounce: Color3.Black() } };
  const root = new TransformNode(`built ${name}`, scene);
  root.position.copyFrom(at);
  root.setEnabled(false); // until everything's there
  const material = (isIn: boolean, mapped: boolean, kind: "" | " thin" | " lamp") => {
    making = pictures;
    const m = new PBRMaterial(`built ${name} ${isIn ? "in" : "out"}${mapped ? " mapped" : ""}${kind}`, scene);
    m.metallic = 0;
    m.roughness = 1;
    m.maxSimultaneousLights = 1; // only the sun
    m.specularIntensity = 0.45;
    if (kind === " thin") m.backFaceCulling = false;
    if (kind === " lamp") m.emissiveColor = new Color3(...lamp).scale(0.5); // what the glow layer goes by
    new BuiltPlugin(m, pictures, mapped ? { lamps, sky } : null, isIn ? glow.inside : glow.outside, skyLight, tint, lamp, mapped ? more.shine : null);
    return m;
  };
  const materials = new Map<string, PBRMaterial>();
  const of = (isIn: boolean, mapped: boolean, kind: "" | " thin" | " lamp") => {
    const key = `${isIn} ${mapped}${kind}`;
    return materials.get(key) ?? (materials.set(key, material(isIn, mapped, kind)).get(key) as PBRMaterial);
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
    const positions = Float32Array.from(take((o) => new Int16Array(packed, o, n * 3), n * 6), (v) => v / (p.unit ?? 2000));
    const normals = Float32Array.from(take((o) => new Int8Array(packed, o, n * 3), n * 3), (v) => v / 127);
    const uv = take((o) => new Int16Array(packed, o, n * 2), n * 4);
    const codes = Float32Array.from(take((o) => new Uint16Array(packed, o, n), n * 2));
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
    m.material = p.name.startsWith("glass") ? panes : of(inside(p.name), p.mapped, more.isThin?.(p.name) ? " thin" : more.isLamp?.(p.name) ? " lamp" : "");
    m.metadata = { dark: !more.isLamp?.(p.name) };
    parts.set(p.name, m);
  }
  return { parts, glow, root };
}

/** A soft dark spot, for under people where no sun reaches. */
export function makeSpot(scene: Scene): DynamicTexture {
  const t = new PaintedTexture("spot", 64, scene, true);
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
