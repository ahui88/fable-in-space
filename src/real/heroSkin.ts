// ─────────────────────────────────────────────────────────────────────────────
// HERO SKIN — the lifelike hero's skin, hair and jacket, changed by what he did.
//
// Nothing is painted over. The graphics card mixes it anew in every frame from a few
// numbers (HeroState), so he changes a little at a time: hair turns gray strand by
// strand, and cracks creep up from his collar. The pictures it reads:
//   head-old, head-oldnrm   the same face at seventy
//   head-map    red: hair. green: the first scar. blue: the later ones
//   head-lines  red: how far to the nearest gold seam, green: to the nearest crack
//               (0 = on it, 1 = 8 mm away or more), blue: where the cracks come first
//   body-map    red: cloth, green: stripes, blue: hands.   body-lines: as for the head
// They are made by scripts/real-people/hero/make.py.
// ─────────────────────────────────────────────────────────────────────────────

import { Color3, type Scene, type Texture } from "../core/babylon";
import { MaterialPluginBase, PBRMaterial, type MaterialDefines, type UniformBuffer } from "../core/babylonModels";
import { personPicture } from "./skin";

/** All 0..1. */
export interface HeroState {
  old: number;
  gray: number;
  good: number;
  evil: number;
  will: number;
  skill: number;
  /** The first scar, and the later ones. */
  scar: number;
  scars: number;
}
export const heroState: HeroState & { seconds: number } = { old: 0, gray: 0, good: 0, evil: 0, will: 0, skill: 0, scar: 0, scars: 0, seconds: 0 };

type Kind = "head" | "body" | "hair" | "eye" | "robotEye" | "hand";

const COMMON = `
float hsLum(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
/** Gray, but not all at once: bright strands first. */
vec3 hsGray(vec3 c, float soft, float much, float bright) {
  float fine = clamp(hsLum(c) / max(soft, 0.03), 0.0, 2.4);
  float first = much > 0.99 ? 1.0 : smoothstep(1.3 - 1.25 * much, 1.75 - 1.25 * much, fine);
  vec3 to = vec3(1.0, 0.985, 0.96) * bright * pow(clamp(soft / 0.27, 0.35, 1.5), 0.8) * pow(max(fine, 0.02), 0.85);
  return mix(c, clamp(to, 0.0, 1.0), first * min(1.0, much * 1.6));
}
/** A line this wide, never thinner than the screen can show. x: how much, y: how close to its middle. */
vec2 hsLine(float d, float wide) {
  float px = max(length(dFdx(vPositionW)), length(dFdy(vPositionW))); // meters
  float w = max(wide, min(px, 0.012) * 1.25);
  return vec2((1.0 - smoothstep(w * 0.25, w, d)) * min(1.0, wide / w + 0.3), clamp(1.0 - d / w, 0.0, 1.0));
}
/** Skin that burns from the inside. reach: how much of it, here. */
vec3 hsBurn(inout vec3 c, float d, float reach, float beat) {
  vec2 l = hsLine(d, 0.0004 + 0.0013 * reach) * smoothstep(0.05, 0.3, reach);
  float near = exp(-d / 0.006) * reach;
  c = mix(c, hsLum(c) * vec3(0.20, 0.18, 0.18), reach * 0.93) * (1.0 - near * 0.5);
  hsHeight -= l.x * 0.0009 + near * 0.0003;
  return ((vec3(1.0, 0.07, 0.006) * (1.0 - l.y) + vec3(1.0, 0.24, 0.025) * l.y) * l.x * 1.7 + vec3(0.8, 0.05, 0.008) * near * 0.09) * beat;
}
vec3 hsSeams(inout vec3 c, float d, float wide, float good) {
  vec2 l = hsLine(d, wide * (0.45 + 0.55 * good)) * smoothstep(0.0, 0.35, good);
  float near = exp(-d / 0.0045) * good;
  vec3 gold = vec3(0.96, 0.60, 0.16);
  c = clamp(mix(c, gold, l.x) * (1.0 + near * vec3(0.16, 0.05, -0.08)), 0.0, 1.0);
  return vec3(1.0, 0.25, 0.022) * (l.x * 0.9 + near * 0.035);
}
`;

const CODE: Record<Kind, string> = {
  head: `
    vec3 hsMap = texture2D(heroMap, hsUv).rgb, hsLn = texture2D(heroLines, hsUv).rgb;
    float hsSkin = (1.0 - hsMap.r) * (hsUv.y > 0.73 || (hsUv.y > 0.59 && hsUv.x < 0.36) ? 0.0 : 1.0);
    hsC = mix(hsC, texture2D(heroOld, hsUv).rgb, heroA.x);
    hsC = mix(hsC, hsGray(hsC, hsLum(textureLod(albedoSampler, hsUv, 5.0).rgb), heroA.y, 0.36), hsMap.r);
    { vec2 cut = vec2(hsMap.g * heroB.z, hsMap.b * heroB.w), round = textureLod(heroMap, hsUv, 4.0).gb * heroB.zw;
      float a = max(cut.x, cut.y) * 0.85, r = clamp((round.x + round.y) * 1.6, 0.0, 0.45);
      hsC *= 1.0 - r * vec3(0.05, 0.42, 0.38);
      hsC = mix(hsC, vec3(0.80, 0.52, 0.46) * (0.55 + 0.8 * hsLum(hsC)), a); hsHeight += a * 0.0005; }
    hsC = mix(hsC, hsLum(hsC) * vec3(0.90, 0.885, 0.88), heroA.w * 0.5 * hsSkin);
    float hsReach = smoothstep(mix(1.02, 0.33, hsE), mix(1.30, 0.62, hsE), hsLn.b) * hsSkin * step(0.001, heroA.w);
    if (hsReach > 0.001) hsGlow += hsBurn(hsC, hsLn.g * 0.008, hsReach, hsBeat);
    if (heroA.z > 0.001) hsGlow += hsSeams(hsC, hsLn.r * 0.008, 0.00072, heroA.z) * hsSkin;`,
  body: `
    vec3 hsMap = texture2D(heroMap, hsUv).rgb, hsLn = texture2D(heroLines, hsUv).rgb;
    float hsRest = max(0.0, 1.0 - hsMap.r - hsMap.g - hsMap.b);
    vec3 hsTo = mix(vec3(1.0), vec3(1.07, 1.066, 1.06), heroA.z) * mix(vec3(1.0), vec3(0.24, 0.225, 0.24), heroA.w);
    vec3 hsStripe = mix(vec3(1.0), vec3(1.057, 1.65, 2.0), heroA.z) * mix(vec3(1.0), vec3(0.50, 0.22, 0.5), heroA.w);
    hsC = mix(hsC, vec3(0.50, 0.36, 0.95) * (0.35 + hsLum(hsC)), hsMap.g * heroB.x * 0.85 * (1.0 - max(heroA.z, heroA.w))); // before the ratios below, which are meant for orange
    hsC *= mix(vec3(1.0), hsTo, hsMap.r) * mix(vec3(1.0), hsStripe, hsMap.g) * mix(1.0, 0.45, heroA.w * hsRest);
    hsC = mix(hsC, vec3(0.11, 0.61, 0.77) * (0.30 + 2.2 * hsLum(hsC)), heroB.y * hsRest * 0.8);
    hsGlow += vec3(0.20, 0.10, 0.85) * hsMap.g * heroB.x * (0.16 + 0.05 * sin(heroC.x * 1.3)) * (1.0 - max(heroA.z, heroA.w) * 0.7);
    hsC *= 1.0 - hsMap.b * heroA.x * vec3(0.03, 0.10, 0.13);
    { float order = smoothstep(mix(1.02, 0.335, hsE), mix(1.30, 0.775, hsE), hsLn.b) * step(0.001, heroA.w), d = hsLn.g * 0.008;
      if (hsMap.b > 0.5) { if (order > 0.001) hsGlow += hsBurn(hsC, d, order, hsBeat); }
      else { vec2 l = hsLine(d, 0.0006 + 0.0013 * order) * smoothstep(0.08, 0.5, order);
        hsC *= 1.0 - exp(-d / 0.010) * order * 0.55;
        hsGlow += (vec3(1.0, 0.07, 0.006) * (1.0 - l.y) + vec3(1.0, 0.24, 0.025) * l.y) * l.x * 1.6 * hsBeat; } }
    if (heroA.z > 0.001) hsGlow += hsSeams(hsC, hsLn.r * 0.008, hsMap.b > 0.5 ? 0.0007 : 0.0012, heroA.z);`,
  hair: `hsC = hsGray(clamp(hsC * mix(1.0, 1.45, heroA.y), 0.0, 1.0), hsLum(textureLod(albedoSampler, hsUv, 5.0).rgb) * 1.3, heroA.y, 0.40);`,
  eye: `
    { float r = length(hsUv - vec2(0.2625, 0.932)), l = hsLum(hsC);
      float iris = (1.0 - smoothstep(0.0215, 0.0245, r)) * smoothstep(0.0075, 0.009, r), white = (1.0 - smoothstep(0.06, 0.075, r)) * smoothstep(0.021, 0.024, r);
      hsC = mix(hsC, vec3(0.16, 0.12, 0.12) * (0.35 + l), white * heroA.w);
      hsC = mix(hsC, vec3(1.0, 0.32, 0.05) * (0.45 + 1.3 * l), iris * heroA.w);
      hsC = mix(hsC, vec3(1.0, 0.74, 0.30) * (0.45 + 1.3 * l), iris * heroA.z);
      hsGlow += iris * (vec3(1.0, 0.22, 0.03) * 1.8 * hsBeat * heroA.w + vec3(1.0, 0.55, 0.14) * 0.45 * heroA.z); }`,
  robotEye: `
    { float r = length(hsUv - vec2(0.2625, 0.932)), l = hsLum(hsC);
      float iris = (1.0 - smoothstep(0.0215, 0.0245, r)) * smoothstep(0.0075, 0.009, r), white = 1.0 - iris, ring = (1.0 - smoothstep(0.033, 0.036, r)) * smoothstep(0.027, 0.030, r);
      hsC = mix(vec3(0.07, 0.07, 0.08) * (0.35 + l), vec3(1.0, 0.10, 0.03) * (0.45 + 1.3 * l), iris) + vec3(0.33) * ring;
      hsGlow += vec3(1.0, 0.045, 0.012) * iris * (2.4 + 0.5 * sin(heroC.x * 2.1)); }`,
  hand: `hsC *= 1.0 - heroA.x * vec3(0.03, 0.10, 0.13); hsC = mix(hsC, hsLum(hsC) * vec3(0.55, 0.52, 0.51), heroA.w * 0.8);`,
};

class HeroPlugin extends MaterialPluginBase {
  constructor(m: PBRMaterial, private readonly kind: Kind, private readonly pictures: Record<string, Texture>) {
    super(m, `Hero ${kind}`, 150, { HEROSKIN: 0 });
    this._enable(true);
  }
  override getClassName(): string { return `Hero${this.kind}`; }
  override prepareDefines(d: MaterialDefines): void {
    (d as unknown as Record<string, number>).HEROSKIN = 1 + Object.keys(CODE).indexOf(this.kind); // shaders are shared by their switches
  }
  override isReadyForSubMesh(): boolean { return Object.values(this.pictures).every((t) => t.isReady()); }
  override getSamplers(s: string[]): void { s.push(...Object.keys(this.pictures)); }
  override getActiveTextures(all: unknown[]): void { all.push(...Object.values(this.pictures)); }
  override hasTexture(t: unknown): boolean { return Object.values(this.pictures).includes(t as Texture); }
  override getUniforms(): { ubo: { name: string; size: number; type: string }[]; fragment: string } {
    const names = ["heroA", "heroB", "heroC"];
    return { ubo: names.map((name) => ({ name, size: 4, type: "vec4" })), fragment: names.map((n) => `uniform vec4 ${n};\n`).join("") };
  }
  override bindForSubMesh(ubo: UniformBuffer): void {
    const h = heroState;
    ubo.updateFloat4("heroA", h.old, h.gray, h.good, h.evil);
    ubo.updateFloat4("heroB", h.will, h.skill, h.scar, h.scars);
    ubo.updateFloat4("heroC", h.seconds, 0, 0, 0);
    for (const [name, t] of Object.entries(this.pictures)) ubo.setTexture(name, t);
  }
  override getCustomCode(shader: string): Record<string, string> | null {
    if (shader !== "fragment") return null;
    // Babylon asks once while this is still being made, only to see which places we use.
    const pictures = this.pictures ?? {};
    const hasOld = "heroOldNrm" in pictures;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `${Object.keys(pictures).map((n) => `uniform sampler2D ${n};\n`).join("")}float hsHeight = 0.0;\n${COMMON}`,
      CUSTOM_FRAGMENT_UPDATE_ALPHA: `
        vec2 hsUv = vMainUV1; vec3 hsC = albedoTexture.rgb, hsGlow = vec3(0.0);
        float hsE = pow(heroA.w, 0.6); // the first cracks come early
        float hsBeat = 0.82 + 0.18 * sin(heroC.x * 1.9 + vPositionW.y * 7.0);
        ${CODE[this.kind]}
        surfaceAlbedo = toLinearSpace(clamp(hsC, 0.0, 1.0)) * vAlbedoColor.rgb;`,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `{
        vec3 dpx = dFdx(vPositionW), dpy = dFdy(vPositionW);
        ${hasOld ? `if (heroA.x > 0.01) {
          vec2 dux = dFdx(hsUv), duy = dFdy(hsUv); float s = dux.x * duy.y - dux.y * duy.x < 0.0 ? -1.0 : 1.0;
          vec3 tt = normalize((dpx * duy.y - dpy * dux.y) * s + 1e-9), bb = normalize((dpy * dux.x - dpx * duy.x) * s + 1e-9);
          vec2 more = (texture2D(heroOldNrm, hsUv).xy - texture2D(bumpSampler, hsUv).xy) * 2.0;
          normalW = normalize(normalW + (tt * more.x + bb * more.y) * heroA.x);
        }` : ""}
        vec3 r1 = cross(dpy, normalW), r2 = cross(normalW, dpx); float dt = dot(dpx, r1);
        vec3 slope = sign(dt) * (dFdx(hsHeight) * r1 + dFdy(hsHeight) * r2);
        normalW = normalize(abs(dt) * normalW - slope * 0.6 + normalW * 1e-9);
      }`,
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: "finalEmissive += hsGlow;",
    };
  }
}

const cut = (m: PBRMaterial) => {
  if (m.albedoTexture) m.albedoTexture.hasAlpha = true;
  m.useAlphaFromAlbedoTexture = true;
  m.transparencyMode = 1;
  m.alphaCutOff = 0.36;
  m.backFaceCulling = false;
  m.twoSidedLighting = true;
};

/** Adds what only the hero has to the materials everybody has. */
export function heroMaterials(mats: Map<string, PBRMaterial>, scene: Scene): void {
  const picture = (part: string, kind: string, isColor = false, least = 1024) => personPicture("hero", part, kind, scene, { light: least, medium: 2048, full: 2048 }, isColor) as Texture;
  const get = (n: string) => mats.get(n) as PBRMaterial;
  new HeroPlugin(get("head"), "head", { heroOld: picture("head", "old"), heroOldNrm: picture("head", "oldnrm"), heroMap: picture("head", "map"), heroLines: picture("head", "lines") });
  new HeroPlugin(get("body"), "body", { heroMap: picture("body", "map"), heroLines: picture("body", "lines") });
  new HeroPlugin(get("opacity"), "hair", {});
  for (const n of ["bodySleeveL", "bodyHandL"]) mats.set(n, get("body"));
  const plainEye = get("eyes").clone("hero eye"); // before it learns anything
  plainEye.albedoTexture = get("head").albedoTexture; // a clone brings its own, empty one
  new HeroPlugin(get("eyes"), "eye", {});
  mats.set("eyeL", get("eyes"));
  new HeroPlugin(plainEye, "robotEye", {});
  mats.set("robotEye", plainEye);

  const make = (name: string, rough: number, metal = 0): PBRMaterial => {
    const m = new PBRMaterial(`hero ${name}`, scene);
    [m.metallic, m.roughness, m.maxSimultaneousLights] = [metal, rough, 6];
    mats.set(name, m);
    return m;
  };
  const beard = make("beard", 0.75);
  beard.albedoTexture = picture("beard", "col", true);
  beard.metallicF0Factor = 0.35;
  beard.environmentIntensity = 0.6;
  cut(beard);
  beard.twoSidedLighting = false; // its locks know which way is out, seen from either side
  const parts = make("parts", 1, 1);
  parts.albedoTexture = picture("parts", "col", true);
  parts.metallicTexture = picture("parts", "spc");
  parts.useRoughnessFromMetallicTextureAlpha = false;
  parts.useRoughnessFromMetallicTextureGreen = true;
  parts.useMetallnessFromMetallicTextureBlue = true;
  for (const s of ["eye", "arm", "shoulder", "jaw", "ear"]) mats.set(`mark ${s}`, parts);
  const hand = make("steelHand", 0.3, 1);
  hand.albedoColor = new Color3(0.3, 0.31, 0.34);
  const tip = make("glow ear", 1);
  tip.albedoColor = Color3.Black();
  tip.emissiveColor = new Color3(2.4, 0.16, 0.05);
  make("bow", 0.4).albedoColor = new Color3(0.012, 0.012, 0.014);
}

/** Suits come when they're worn for the first time: most heroes never buy one. */
export function suitMaterials(name: "tux" | "gold", mats: Map<string, PBRMaterial>, scene: Scene): PBRMaterial[] {
  const size = { light: 512, medium: 1024, full: 2048 };
  const picture = (kind: string, isColor: boolean) => personPicture("hero", name, kind, scene, size, isColor) as Texture;
  const [col, nrm] = [picture("col", true), picture("nrm", false)];
  const make = (n: string) => {
    const m = new PBRMaterial(`hero ${n}`, scene);
    [m.albedoTexture, m.bumpTexture, m.invertNormalMapY, m.maxSimultaneousLights] = [col, nrm, true, 6];
    [m.metallic, m.roughness] = [0, 0.66];
    mats.set(n, m);
    return m;
  };
  const suit = make(name);
  if (name === "gold") [suit.metallic, suit.roughness] = [0.45, 0.4];
  const skin = make(`${name}HandR`);
  new HeroPlugin(skin, "hand", {});
  mats.set(`${name}HandL`, skin);
  return [suit, skin];
}
