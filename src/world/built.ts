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
import { MaterialPluginBase, PBRMaterial, RawTexture2DArray, VertexBuffer, type MaterialDefines, type UniformBuffer } from "../core/babylonModels";
import { unpack } from "../core/packed";
import { afterReset, kindFor, showStack, smallTexture, squeeze, type Packed } from "../look/squeeze/squeeze";

const files = import.meta.glob(["../assets/town/*.webp", "../assets/town/*.bin"], { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const url = (name: string): string | undefined => files[`../assets/town/${name}`];

/**
 * What the pictures share. Loaded once, for all buildings. Relief comes in two sizes: walls need it
 * sharp, small things don't. `where` says for each layer: its place in the big stack, or 100 + its place in the small one.
 */
interface Stack { color: RawTexture2DArray; relief: RawTexture2DArray; small: RawTexture2DArray }
const exact = { premultiplyAlpha: "none", colorSpaceConversion: "none" } as const;
let stack: Promise<Stack> | null = null;
/** That `where`, for the shader. Out here, because a material asks for its shader before its plugin is done being made. */
let where = "";
const LAYERS = Object.keys(files).filter((f) => /\/col-\d+\.webp$/.test(f)).length;

async function loadStack(scene: Scene, size: number): Promise<Stack> {
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
  const open = async (name: string): Promise<HTMLImageElement | null> => {
    const at = url(name);
    if (!at) return null;
    const image = new Image();
    // Not image.decode(): that would unpack all of them at once, a few hundred MB
    await new Promise((done, fail) => {
      image.onload = done;
      image.onerror = () => fail(new Error(`${name} didn't load`));
      image.src = at;
    });
    return image;
  };
  const read = (image: HTMLImageElement, to: number): Uint8ClampedArray => {
    c.width = c.height = to;
    ctx.drawImage(image, 0, 0, to, to);
    return ctx.getImageData(0, 0, to, to).data;
  };
  const make = (data: Uint8Array, to: number) => {
    const t = new RawTexture2DArray(data, to, to, data.length / (to * to * 4), 5, scene, true, false, 3);
    t.wrapU = t.wrapV = 1;
    t.anisotropicFilteringLevel = size > 600 ? 8 : 2;
    return t;
  };
  const names = Array.from({ length: LAYERS }, (_, i) => String(i).padStart(2, "0"));
  const all = async (kind: string) => Promise.all(names.map((n) => open(`${kind}-${n}.webp`)));
  const [colors, reliefs, metals] = await Promise.all([all("col"), all("nrm"), all("met")]);
  /** Lets the picture on the screen go on in between. */
  const breathe = () => new Promise((done) => setTimeout(done));
  const fill = async (of: number[], to: number, get: (i: number) => Uint8ClampedArray) => {
    const each = to * to * 4;
    const data = new Uint8Array(each * Math.max(1, of.length));
    for (const [k, i] of of.entries()) {
      data.set(get(i), k * each);
      if (k % 4 === 3) await breathe();
    }
    return make(data, to);
  };
  const relief = (to: number) => (i: number) => {
    const metal = metals[i] ? read(metals[i], to) : null;
    const data = read(reliefs[i] as HTMLImageElement, to);
    for (let p = 3; p < data.length; p += 4) data[p] = metal ? metal[p - 3] : 0;
    return data;
  };
  /** Packed, if the graphics card knows how. Otherwise the way it always was. */
  const stackOf = async (of: number[], to: number, isRelief: boolean, plain: () => Promise<RawTexture2DArray>): Promise<RawTexture2DArray> => {
    const kind = kindFor(scene.getEngine());
    const bitmap = (image: HTMLImageElement) => createImageBitmap(image, image.naturalWidth === to ? exact : { ...exact, resizeWidth: to, resizeHeight: to, resizeQuality: "high" });
    const packed = (): Promise<(Packed | null)[]> => Promise.all(of.map((i) => squeeze(kind, async () => {
      const metal = isRelief ? metals[i] : null;
      return { picture: await bitmap((isRelief ? reliefs : colors)[i] as HTMLImageElement), metal: metal && (await bitmap(metal)), zeroAlpha: isRelief && !metal };
    }).catch(() => null)));
    const isWhole = (l: (Packed | null)[]): l is Packed[] => l.length > 0 && l.every((x) => x !== null);
    const layers = kind ? await packed() : [];
    if (!isWhole(layers)) return plain();
    const t = new RawTexture2DArray(new Uint8Array(4), 1, 1, 1, 5, scene, false, false, 3);
    t.wrapU = t.wrapV = 1;
    t.anisotropicFilteringLevel = size > 600 ? 8 : 2;
    showStack(t, layers, scene);
    afterReset(scene, () => void packed().then((l) => isWhole(l) && showStack(t, l, scene)));
    return t;
  };
  const isSmall = (i: number) => size < 600 || (reliefs[i] as HTMLImageElement).naturalWidth < 600;
  const order = names.map((_, i) => i);
  const [big, small] = [order.filter((i) => !isSmall(i)), order.filter(isSmall)];
  where = order.map((i) => (isSmall(i) ? 100 + small.indexOf(i) : big.indexOf(i)).toFixed(1)).join(", ");
  const color = await stackOf(order, size, false, () => fill(order, size, (i) => read(colors[i] as HTMLImageElement, size)));
  const few = await stackOf(small, 512, true, () => fill(small, 512, relief(512)));
  return { color, relief: big.length > 0 ? await stackOf(big, 1024, true, () => fill(big, 1024, relief(1024))) : few, small: few };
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
  constructor(material: PBRMaterial, private readonly stack: Stack, private readonly spots: { lamps: Texture; sky: Texture } | null, private readonly glow: Glow, private readonly skyLight: HemisphericLight, private readonly tint: () => number, private readonly lamp: readonly [number, number, number]) {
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
    return this.stack.color.isReady() && this.stack.relief.isReady() && this.stack.small.isReady() && (!this.spots || (this.spots.lamps.isReady() && this.spots.sky.isReady()));
  }
  override getSamplers(s: string[]): void {
    s.push("builtColor", "builtRelief", "builtSmall", "builtLamps", "builtSky");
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
    ubo.updateFloat4("builtMore", this.tint(), ...this.lamp);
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
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `varying vec4 vBuiltAt; varying vec4 vBuiltLit; varying float vBuiltCode; varying vec3 vBuiltP;
        uniform highp sampler2DArray builtColor; uniform highp sampler2DArray builtRelief; uniform highp sampler2DArray builtSmall;
        const float builtWhere[${LAYERS}] = float[${LAYERS}](${where});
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
        // 1 to 4: a picture that shines, like a screen. 5 and up: a lamp
        finalEmissive += builtShines > 4.5 ? builtMore.yzw * (builtShines - 4.0) * 1.5 * max(builtUp.w, 0.12) * (0.35 + dot(builtBase, vec3(0.6))) : builtBase * builtShines * 1.3;
      }`,
    };
  }
}

interface Shape { name: string; corners: number; indices: number; wide: boolean; most: number; at: [number, number, number]; mapped: boolean }

/** One building's meshes, by the names its script gave them. */
export interface Built { parts: Map<string, Mesh>; glow: { inside: Glow; outside: Glow }; root: TransformNode }

/** @param lamp the color of its lamps
 *  @param inside which parts are indoors: their lamps burn all day, and the sky only reaches them through windows */
export async function loadBuilt(scene: Scene, name: string, at: Vector3, lamp: readonly [number, number, number], inside: (part: string) => boolean, isLight: boolean, tint: () => number): Promise<Built> {
  const [pictures, packed] = await Promise.all([(stack ??= loadStack(scene, isLight ? 512 : 1024)), unpack(url(`${name}.bin`) as string)]);
  const picture = (file: string) => new Promise<Texture>((done, fail) => {
    const t = smallTexture(url(file) as string, scene, { flip: false, onLoad: () => done(t), onError: (m) => fail(new Error(m)) });
    t.gammaSpace = false;
    t.wrapU = t.wrapV = 0;
  });
  const [lamps, sky] = await Promise.all([picture(`${name}-lamps.webp`), picture(`${name}-sky.webp`)]);
  const skyLight = scene.getLightByName("skyLight") as HemisphericLight;
  const glow = { inside: { lamps: 1, sky: 1, bounce: Color3.Black() }, outside: { lamps: 0, sky: 1, bounce: Color3.Black() } };
  const root = new TransformNode(`built ${name}`, scene);
  root.position.copyFrom(at);
  root.setEnabled(false); // until everything's there
  const material = (isIn: boolean, mapped: boolean) => {
    const m = new PBRMaterial(`built ${name} ${isIn ? "in" : "out"}${mapped ? " mapped" : ""}`, scene);
    m.metallic = 0;
    m.roughness = 1;
    m.maxSimultaneousLights = 1; // only the sun
    m.specularIntensity = 0.45;
    new BuiltPlugin(m, pictures, mapped ? { lamps, sky } : null, isIn ? glow.inside : glow.outside, skyLight, tint, lamp);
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
    m.material = p.name.startsWith("glass") ? panes : of(inside(p.name), p.mapped);
    m.metadata = { dark: true };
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
