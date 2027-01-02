// REAL SKIN — materials for lifelike people: skin that lets light in, wet eyes, hair in strands, cloth from photographs.
import { Color3, Texture, type Scene } from "../core/babylon";
import { MaterialPluginBase, RawTexture, PBRMaterial, type MaterialDefines, type UniformBuffer } from "../core/babylonModels";
import type { Graphics } from "../look/film";
import { afterReset, kindFor, show as showPacked, squeeze, TURN } from "../look/squeeze/squeeze";

const files = import.meta.glob("../assets/real/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
export interface RealPart { name: string; alpha: boolean; normal: boolean; shine: boolean }

/**
 * Two things ordinary shading misses. Light goes into skin and comes out a little farther on, redder: so the edge of a
 * shadow on a face is soft and warm, and ears glow against the sun. And skin has pores, which only show up close.
 */
class SkinPlugin extends MaterialPluginBase {
  constructor(m: PBRMaterial, private readonly soft: number, private readonly pores: RawTexture | null) {
    super(m, "RealSkin", 160, { REALSKIN: true, REALPORES: false });
    this._enable(true);
  }
  override getClassName(): string { return "RealSkin"; }
  override prepareDefines(d: MaterialDefines): void {
    const is = d as unknown as Record<string, boolean>;
    is.REALSKIN = true;
    is.REALPORES = this.pores !== null; // shaders are shared by their switches: skin with and without pores must differ in one
  }
  override isReadyForSubMesh(): boolean { return !this.pores || this.pores.isReady(); }
  override getSamplers(s: string[]): void { if (this.pores) s.push("poreMap"); }
  override getActiveTextures(): void { /* shared */ }
  override getUniforms(): { ubo: { name: string; size: number; type: string }[]; fragment: string } {
    return { ubo: [{ name: "realSkin", size: 4, type: "vec4" }], fragment: "uniform vec4 realSkin;\n" };
  }
  override bindForSubMesh(ubo: UniformBuffer): void {
    ubo.updateFloat4("realSkin", this.soft, 0, 0, 0);
    if (this.pores) ubo.setTexture("poreMap", this.pores);
  }
  override getCustomCode(shader: string): Record<string, string> | null {
    if (shader !== "fragment") return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: this.pores ? "uniform sampler2D poreMap;\n" : "",
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: this.pores ? `{
        vec2 puv = vMainUV1 * 26.0; vec3 pore = texture2D(poreMap, puv).xyz * 2.0 - 1.0;
        vec3 dpx = dFdx(vPositionW), dpy = dFdy(vPositionW); vec2 dux = dFdx(puv), duy = dFdy(puv);
        float det = dux.x * duy.y - dux.y * duy.x; float s = det < 0.0 ? -1.0 : 1.0;
        vec3 tt = normalize((dpx * duy.y - dpy * dux.y) * s + 1e-9), bb = normalize((dpy * dux.x - dpx * duy.x) * s + 1e-9);
        float close = clamp(1.6 - length(vPositionW - vEyePosition.xyz) * 0.5, 0.0, 1.0);
        normalW = normalize(normalW + (tt * pore.x + bb * pore.y) * 0.55 * close);
      }` : "",
      // Light wraps around the form a little, most of all the red in it.
      "!info\\.diffuse=computeDiffuseLighting\\(preInfo,([^)]*)\\);": `
        info.diffuse = computeDiffuseLighting(preInfo, $1);
        { vec3 wrap = vec3(0.42, 0.17, 0.10) * realSkin.x; float nl = preInfo.NdotLUnclamped; vec3 w = max((vec3(nl) + wrap) / (1.0 + wrap), vec3(0.0));
          info.diffuse = mix(info.diffuse, preInfo.attenuation * $1 * 0.3183 * w * 0.98, 0.85); }`,
    };
  }
}

let poreMap: RawTexture | null = null;
/** Tiny dents and the fine net of lines between them, made up here. */
function pores(scene: Scene): RawTexture {
  if (poreMap) return poreMap;
  const N = 256;
  const h = new Float32Array(N * N);
  let seed = 77;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1500; i++) {
    const [cx, cy, r, d] = [rnd() * N, rnd() * N, 1.6 + rnd() * 2.6, 0.3 + rnd() * 0.7];
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) h[((Math.floor(cy) + y + N) % N) * N + ((Math.floor(cx) + x + N) % N)] -= d * Math.exp(-(x * x + y * y) / (r * r));
  }
  const px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const at = (a: number, b: number) => h[((b + N) % N) * N + ((a + N) % N)];
    const [dx, dy] = [(at(x + 1, y) - at(x - 1, y)) * 0.55, (at(x, y + 1) - at(x, y - 1)) * 0.55];
    const l = 1 / Math.hypot(dx, dy, 1);
    px.set([(-dx * l * 0.5 + 0.5) * 255, (-dy * l * 0.5 + 0.5) * 255, (l * 0.5 + 0.5) * 255, 255], (y * N + x) * 4);
  }
  poreMap = RawTexture.CreateRGBATexture(px, N, N, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  poreMap.wrapU = poreMap.wrapV = Texture.WRAP_ADDRESSMODE;
  return poreMap;
}

/**
 * People's pictures are the most this game keeps on a graphics card: 22 MB for one large face. So they
 * come in the size that fits the graphics setting, and change when it does.
 */
interface Picture { t: Texture; url: string; now: number; isHero: boolean; most: Record<Graphics, number> }
const pictures: Picture[] = [];
let level: Graphics = "medium";

let isWatching = false;
/** After a reset of the graphics card, Babylon draws every picture again, but these were thrown away once they were on it. */
function watch(scene: Scene): void {
  if (isWatching) return;
  isWatching = true;
  afterReset(scene, () => {
    for (const p of pictures) p.now = 0;
    void showAll(() => true);
  });
}

async function show(p: Picture): Promise<void> {
  if (!pictures.includes(p)) pictures.push(p);
  const size = p.most[level];
  if (size === p.now) return;
  p.now = size;
  const plain = { premultiplyAlpha: "none", colorSpaceConversion: "none" } as const;
  const open = async () => {
    const image = new Image();
    image.src = p.url;
    await image.decode();
    return createImageBitmap(image, size < image.naturalWidth ? { ...plain, resizeWidth: size, resizeHeight: Math.round((size * image.naturalHeight) / image.naturalWidth), resizeQuality: "high" } : plain);
  };
  const scene = p.t.getScene();
  const packed = scene && (await squeeze(kindFor(scene.getEngine()), { file: p.url, size, turn: p.isHero ? TURN.hero : TURN.others, isWanted: () => p.now === size }));
  if (p.now !== size) return; // another size was asked for meanwhile
  if (packed) return showPacked(p.t, packed, scene);
  const small = await open();
  p.t.updateURL(`${p.url}#${size}`, small, () => small.close());
}

/** All of them again. The packers take a few at a time; without packers we do. */
async function showAll(goesOn: () => boolean): Promise<void> {
  const each = (p: Picture) => show(p).catch((e) => console.warn("A picture didn't load", e));
  const scene = pictures[0]?.t.getScene();
  if (scene && kindFor(scene.getEngine())) return void (await Promise.all(pictures.map(each)));
  for (const p of [...pictures]) if (goesOn()) await each(p);
}

export async function setPeopleDetail(to: Graphics): Promise<void> {
  if (to === level) return;
  level = to;
  await showAll(() => level === to); // it may change again meanwhile
}

/** One picture of a person, packed for the graphics card, in the size that fits the setting. Null if there is none. */
export function personPicture(who: string, part: string, kind: string, scene: Scene, most: Record<Graphics, number>, isColor: boolean): Texture | null {
  const url = files[`../assets/real/${who}-${part}-${kind}.webp`];
  if (!url) return null;
  const t = new Texture(null, scene, false, false);
  watch(scene);
  void show({ t, url, now: 0, isHero: who === "hero", most }).catch((e) => console.warn(`${who}'s ${part} didn't load`, e));
  t.gammaSpace = isColor;
  t.anisotropicFilteringLevel = 8;
  return t;
}

export function realMaterials(who: string, parts: RealPart[], scene: Scene): Map<string, PBRMaterial> {
  const picture = (part: string, kind: string, color: boolean): Texture | null => {
    const url = files[`../assets/real/${who}-${part}-${kind}.webp`];
    if (!url) return null;
    const t = new Texture(null, scene, false, false);
    const face = part === "head" && kind === "col";
    const isExtra = /^(walker|patron|patient|shopper)/.test(who);
    void show({ t, url, now: 0, isHero: who === "hero", most: { light: face ? 1024 : 512, medium: face && isExtra ? 1024 : 2048, full: face && isExtra ? 1024 : 2048 } }).catch((e) => console.warn(`${who}'s ${part} didn't load`, e));
    t.gammaSpace = color;
    t.anisotropicFilteringLevel = 8;
    return t;
  };
  watch(scene);
  const out = new Map<string, PBRMaterial>();
  for (const p of parts) {
    const m = new PBRMaterial(`${who} ${p.name}`, scene);
    const col = picture(p.name, "col", true);
    m.albedoTexture = col;
    m.metallic = 0;
    m.environmentIntensity = 1;
    if (p.normal) {
      m.bumpTexture = picture(p.name, "nrm", false);
      m.invertNormalMapY = true;
    }
    if (p.shine) {
      m.metallicTexture = picture(p.name, "spc", false); // green = how rough
      m.useRoughnessFromMetallicTextureAlpha = false;
      m.useRoughnessFromMetallicTextureGreen = true;
      m.useMetallnessFromMetallicTextureBlue = false;
    }
    const head = p.name === "head";
    m.roughness = head ? 0.82 : p.shine ? 1 : 0.7;
    if (head) {
      m.metallicF0Factor = 0.72; // skin mirrors a little less than plastic
      new SkinPlugin(m, 1, pores(scene));
    } else if (p.name === "body") new SkinPlugin(m, 0.35, null);
    if (p.alpha && col) {
      col.hasAlpha = true;
      m.useAlphaFromAlbedoTexture = true;
      m.transparencyMode = 1; // cut out, strand by strand
      m.alphaCutOff = 0.42;
      m.backFaceCulling = false;
      m.twoSidedLighting = true;
      m.roughness = 0.8;
      m.metallicF0Factor = 0.3;
      m.specularIntensity = 0.35;
      m.environmentIntensity = 0.4;
      if (p.name.includes("glasses")) { m.transparencyMode = 2; m.roughness = 0.08; }
    }
    m.maxSimultaneousLights = 6;
    out.set(p.name, m);
  }
  const eyes = new PBRMaterial(`${who} eyes`, scene);
  eyes.albedoTexture = out.get("head")?.albedoTexture ?? null;
  eyes.metallic = 0;
  eyes.roughness = 0.32;
  eyes.clearCoat.isEnabled = true; // the wet part on top
  eyes.clearCoat.roughness = 0.03;
  eyes.clearCoat.intensity = 0.4;
  eyes.environmentIntensity = 0.5;
  eyes.albedoColor = new Color3(0.86, 0.86, 0.86); // lids and lashes shade them
  out.set("eyes", eyes);
  return out;
}
