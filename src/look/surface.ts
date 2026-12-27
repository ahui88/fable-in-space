// ─────────────────────────────────────────────────────────────────────────────
// SURFACE — what everything is made of: painted metal, wood, rock, cloth...
//
// One material draws the whole world. A shape's corners carry its paint color, and in the
// color's fourth number which surface it is. The graphics card then adds the grain, the
// dents, the chipped paint and the dirt. How much of that shows is decided by how the hero
// sees the world (look/viewpoint.ts), so rust can grow in front of your eyes without a
// single picture being swapped.
//
// "world" surfaces are for things that stand still: the pattern runs on from wall to wall.
// "own" surfaces are for things that move: the pattern sticks to them.
// ─────────────────────────────────────────────────────────────────────────────

import factsUrl from "../assets/look/surface-facts.webp?url";
import reliefUrl from "../assets/look/surface-relief.webp?url";
import type { View } from "../config/viewData";
import { Color3, type Mesh, type Scene } from "../core/babylon";
import { dataUrlBytes } from "../core/dataUrl";
import { MaterialPluginBase, PBRMaterial, RawTexture2DArray, VertexBuffer, type MaterialDefines, type UniformBuffer } from "../core/babylonModels";

/** In the order of scripts/build-surfaces.py. "post" is wood with its boards standing up. */
export const KINDS = ["paint", "metal", "wood", "plaster", "rock", "ground", "cloth", "leather", "concrete", "smooth", "carpet", "post"] as const;
export type Kind = (typeof KINDS)[number];
const TILES = 11;
const SIZE = 512;

/** What the shader needs to know: tiles per meter, roughness, metal, how easily it wears, how polished it can get, depth of the relief. */
const FACTS: Record<Kind, [number, number, number, number, number, number]> = {
  paint: [0.45, 0.5, 0.1, 1, 1, 0.55],
  metal: [0.6, 0.42, 0.55, 1, 1, 0.5],
  wood: [0.5, 0.72, 0, 0.45, 0.85, 0.9],
  plaster: [0.35, 0.86, 0, 0.3, 0.55, 0.6],
  rock: [0.11, 0.92, 0, 0, 0.6, 1],
  ground: [0.22, 0.95, 0, 0, 0.6, 1],
  cloth: [2.2, 0.92, 0, 0.1, 0.1, 0.5],
  leather: [1.6, 0.55, 0, 0.4, 0.5, 0.6],
  concrete: [0.3, 0.8, 0, 0.35, 0.75, 0.6],
  smooth: [0.5, 0.32, 0, 0.3, 1, 0.4],
  carpet: [0.7, 0.97, 0, 0, 0, 0.7],
  post: [0.5, 0.72, 0, 0.45, 0.85, 0.9],
};

/** Shared by every surface: set once per frame, used by all of them. */
const seen = { wear: 0.3, dirt: 0.45, shine: 0.1, color: 1, light: 1 };
export function seeSurfaces(v: View): void {
  seen.wear = v.wear;
  seen.dirt = v.dirt;
  seen.shine = v.shine;
  seen.color = v.color;
  seen.light = v.light;
}

let pictures: { facts: RawTexture2DArray; relief: RawTexture2DArray } | null = null;

/** Both strips, cut into tiles. Until they are here, surfaces are plain. */
export async function loadSurfaces(scene: Scene): Promise<void> {
  const cut = async (url: string) => {
    const bytes = dataUrlBytes(url) ?? new Uint8Array(await (await fetch(url)).arrayBuffer());
    const image = await createImageBitmap(new Blob([bytes], { type: "image/webp" }), { colorSpaceConversion: "none" });
    const c = document.createElement("canvas");
    [c.width, c.height] = [SIZE, SIZE * TILES];
    const ctx = c.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
    ctx.drawImage(image, 0, 0);
    const t = new RawTexture2DArray(new Uint8Array(ctx.getImageData(0, 0, SIZE, SIZE * TILES).data.buffer), SIZE, SIZE, TILES, 5, scene, true, false, 3);
    t.wrapU = t.wrapV = 1;
    t.anisotropicFilteringLevel = 8;
    return t;
  };
  const [facts, relief] = await Promise.all([cut(factsUrl), cut(reliefUrl)]);
  pictures = { facts, relief };
  scene.onDisposeObservable.addOnce(() => (pictures = null));
  for (const p of plugins) p.markAllDefinesAsDirty();
}

const plugins = new Set<SurfacePlugin>();
const number = (n: number) => (Number.isInteger(n) ? `${n}.0` : `${n}`);
const table = KINDS.map((k) => `vec3(${FACTS[k].slice(0, 3).map(number).join(",")})`).join(",");
const table2 = KINDS.map((k) => `vec3(${FACTS[k].slice(3).map(number).join(",")})`).join(",");

class SurfacePlugin extends MaterialPluginBase {
  constructor(material: PBRMaterial, private readonly isWorld: boolean, private readonly fixed: Kind | null, private readonly scale: number, private readonly own: Wear | null) {
    super(material, "Surface", 150, { SURFACE: false, SURFACE_WORLD: false, SURFACE_PAINT: false, SURFACE_RELIEF: false });
    plugins.add(this);
    material.onDisposeObservable.addOnce(() => plugins.delete(this));
    this._enable(true);
  }

  static relief = true;

  override prepareDefines(defines: MaterialDefines): void {
    const d = defines as unknown as Record<string, boolean>;
    d.SURFACE = pictures !== null;
    d.SURFACE_WORLD = this.isWorld;
    d.SURFACE_PAINT = (this._material as PBRMaterial).albedoTexture === null;
    d.SURFACE_RELIEF = SurfacePlugin.relief;
  }
  override getClassName(): string {
    return "SurfacePlugin";
  }
  override isReadyForSubMesh(): boolean {
    return pictures === null || (pictures.facts.isReady() && pictures.relief.isReady());
  }
  override getSamplers(samplers: string[]): void {
    samplers.push("surfFacts", "surfRelief");
  }
  override getActiveTextures(): void { /* shared by everyone, so nobody may throw them away */ }
  override getUniforms(): { ubo: { name: string; size: number; type: string }[]; fragment: string } {
    return {
      ubo: [{ name: "surfSeen", size: 4, type: "vec4" }, { name: "surfOwn", size: 4, type: "vec4" }],
      fragment: "#ifdef SURFACE\nuniform vec4 surfSeen;\nuniform vec4 surfOwn;\n#endif\n",
    };
  }
  override bindForSubMesh(ubo: UniformBuffer): void {
    if (!pictures) return;
    const w = this.own ?? seen;
    ubo.updateFloat4("surfSeen", w.wear, w.dirt, w.shine, seen.color * (this.own ? 0.74 : 1));
    ubo.updateFloat4("surfOwn", this.fixed === null ? -1 : KINDS.indexOf(this.fixed), this.scale, seen.light, this.isWorld ? 1 : 0);
    ubo.setTexture("surfFacts", pictures.facts);
    ubo.setTexture("surfRelief", pictures.relief);
  }

  override getCustomCode(shader: string): Record<string, string> | null {
    if (shader === "vertex")
      return {
        CUSTOM_VERTEX_DEFINITIONS: "#ifdef SURFACE\nvarying vec3 vSurfAt;\nvarying vec3 vSurfUp;\nvarying float vSurfKind;\n#endif\n",
        CUSTOM_VERTEX_MAIN_END: `#ifdef SURFACE
          #ifdef SURFACE_WORLD
            vSurfAt = vPositionW; vSurfUp = vNormalW;
          #else
            vSurfAt = position; vSurfUp = normal;
          #endif
          #ifdef VERTEXCOLOR
            vSurfKind = color.a * 16.0;
          #else
            vSurfKind = 0.0;
          #endif
        #endif`,
      };
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `#ifdef SURFACE
        varying vec3 vSurfAt; varying vec3 vSurfUp; varying float vSurfKind;
        uniform highp sampler2DArray surfFacts; uniform highp sampler2DArray surfRelief;
        float surfRough = -1.0; float surfGloss = 1.0; float surfMetal = 0.0;
        const vec3 SURF_A[${KINDS.length}] = vec3[${KINDS.length}](${table});
        const vec3 SURF_B[${KINDS.length}] = vec3[${KINDS.length}](${table2});
        // Leans the surface the way its picture says, wherever the picture is stretched to.
        vec3 surfLean(vec3 n, vec3 p, vec2 uv, vec2 lean) {
          vec3 dx = dFdx(p), dy = dFdy(p); vec2 ux = dFdx(uv), uy = dFdy(uv);
          vec3 a = cross(dy, n), b = cross(n, dx);
          vec3 t = a * ux.x + b * uy.x, s = a * ux.y + b * uy.y;
          float m = inversesqrt(max(max(dot(t, t), dot(s, s)), 1e-20));
          return (t * lean.x + s * lean.y) * m;
        }
      #endif`,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `#ifdef SURFACE
      {
        int kind = int((surfOwn.x < 0.0 ? vSurfKind : surfOwn.x) + 0.5);
        kind = clamp(kind, 0, ${KINDS.length - 1});
        vec3 A = SURF_A[kind], B = SURF_B[kind];
        bool stands = kind == 11; float tile = stands ? 2.0 : float(kind);
        vec3 at = vSurfAt * A.x * surfOwn.y;
        // Seen from three sides; flat walls need only one of them.
        vec3 share = pow(abs(normalize(vSurfUp)), vec3(6.0)); share /= share.x + share.y + share.z;
        vec4 facts = vec4(0.0); vec3 relief = vec3(0.0); vec3 lean = vec3(0.0);
        for (int i = 0; i < 3; i++) {
          vec2 uv = i == 0 ? at.zy : i == 1 ? at.xz : at.xy;
          if (stands) uv = uv.yx;
          vec2 gx = dFdx(uv), gy = dFdy(uv);
          float w = i == 0 ? share.x : i == 1 ? share.y : share.z;
          if (w < 0.1) continue;
          facts.rgb += w * textureGrad(surfFacts, vec3(uv, tile), gx, gy).rgb;
          #ifdef SURFACE_RELIEF
            vec3 r = textureGrad(surfRelief, vec3(uv, tile), gx, gy).rgb;
            relief += w * r;
            lean += w * surfLean(normalW, vPositionW, uv, (r.rg - 0.5) * 2.0);
          #endif
          facts.a += w;
        }
        facts.rgb /= facts.a; relief /= facts.a;
        // The pictures repeat, wear shouldn't: some spots get more of it than others.
        vec3 far = vSurfAt * 0.37; float uneven = sin(far.x * 1.3 + 2.0 * sin(far.y * 0.9 + far.z)) * sin(far.z * 1.7 + 2.0 * sin(far.x * 0.6 - far.y));
        facts.g += 0.075 * uneven - 0.02; facts.b += 0.05 * uneven;
        float wear = surfSeen.x * B.x, shine = surfSeen.z * B.y;
        if (kind == 2 || kind == 11) { shine *= 1.3; }
        float shade = (facts.r - 0.5) * (kind == 5 || kind == 6 ? 1.0 : 2.0);
        if (kind == 6) facts.b -= 0.12; // clothes get washed
        #ifdef SURFACE_PAINT
          surfaceAlbedo = pow(max(surfaceAlbedo, vec3(0.0)), vec3(2.2));
        #endif
        float gray = dot(surfaceAlbedo, vec3(0.3, 0.59, 0.11));
        surfaceAlbedo = max(mix(vec3(gray), surfaceAlbedo, surfSeen.w), vec3(0.0)) * surfOwn.z;
        surfaceAlbedo *= 1.0 + shade * mix(1.0, 0.18, shine);
        // Paint comes off where the picture says, more of it the worse he sees things.
        float chipFrom = mix(1.02, 0.52, wear);
        float chip = wear > 0.01 ? smoothstep(chipFrom, chipFrom + 0.035, facts.g) : 0.0;
        float rim = wear > 0.01 ? smoothstep(chipFrom - 0.07, chipFrom + 0.01, facts.g) - chip : 0.0;
        vec3 bare = A.z > 0.05 ? vec3(0.10, 0.045, 0.02) : surfaceAlbedo * 0.45;
        surfaceAlbedo = mix(surfaceAlbedo, bare * 2.2, rim * 0.55);
        surfaceAlbedo = mix(surfaceAlbedo, bare, chip * 0.9);
        float dirt = surfSeen.y * smoothstep(0.80 - 0.42 * surfSeen.y, 1.0, facts.b + 0.12);
        #ifdef SURFACE_WORLD
          dirt = max(dirt, surfSeen.y * 0.55 * smoothstep(0.9, 0.0, vPositionW.y + (facts.b - 0.5)) * (kind == 5 || kind == 4 || kind == 10 ? 0.0 : 1.0) * step(-1.0, vPositionW.y));
        #endif
        if (kind == 4 || kind == 5) dirt *= 0.3;
        surfaceAlbedo = mix(surfaceAlbedo, surfaceAlbedo * vec3(0.42, 0.33, 0.25) + vec3(0.012, 0.008, 0.005), clamp(dirt, 0.0, 1.0) * 0.75);
        surfRough = A.y + (relief.b - 0.5) + 0.25 * dirt + 0.3 * chip;
        if (kind == 4 || kind == 5) shine = 0.0; // smoother, but never wet
        surfRough = clamp(mix(surfRough, 0.16 + 0.25 * A.y, shine * 0.85), 0.08, 1.0);
        surfMetal = clamp(A.z * (1.0 - 0.8 * chip) * (1.0 - 0.6 * dirt), 0.0, 1.0);
        surfGloss = mix(1.0, 0.12, smoothstep(0.78, 0.92, A.y)); // cloth, sand and rock don't glare
        #ifdef SURFACE_RELIEF
          normalW = normalize(normalW + lean * B.z * mix(1.0, 0.15, surfSeen.z * B.y) + normalW * 0.0);
        #endif
      }
      #endif`,
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `#ifdef SURFACE
        #ifdef SPECULARTERM
          finalSpecularScaled *= surfGloss;
        #endif
        #ifdef REFLECTION
          finalRadianceScaled *= surfGloss;
        #endif
      #endif`,
      CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS: "#ifdef SURFACE\nif (surfRough >= 0.0) metallicRoughness = vec2(surfMetal, surfRough);\n#endif\n",
    };
  }
}

/** Without the relief everything still has its grain and its rust, for half the price. */
export function setRelief(on: boolean): void {
  if (SurfacePlugin.relief === on) return;
  SurfacePlugin.relief = on;
  for (const p of plugins) p.markAllDefinesAsDirty();
  // Seen at a slant, pictures need extra care to stay sharp. That costs, too.
  if (pictures) pictures.facts.anisotropicFilteringLevel = pictures.relief.anisotropicFilteringLevel = on ? 8 : 2;
}

export interface SurfaceOptions {
  /** Things that stand still share one pattern. */
  world?: boolean;
  /** All of it is this, whatever the corners say. */
  kind?: Kind;
  /** Bigger: a finer pattern. */
  scale?: number;
  /** Worn by its own story, not by how the hero sees the world. May change at any time. */
  own?: Wear;
}
interface Wear { wear: number; dirt: number; shine: number }

export function surface(name: string, scene: Scene, o: SurfaceOptions = {}): PBRMaterial {
  const m = new PBRMaterial(name, scene);
  m.albedoColor = Color3.White();
  m.metallic = 0;
  m.roughness = 0.8;
  new SurfacePlugin(m, o.world ?? false, o.kind ?? null, o.scale ?? 1, o.own ?? null);
  return m;
}

const shared = new WeakMap<Scene, { world?: PBRMaterial; own?: PBRMaterial }>();
/** The one material for (nearly) everything. */
export function sharedSurface(scene: Scene, which: "world" | "own"): PBRMaterial {
  let s = shared.get(scene);
  if (!s) shared.set(scene, (s = {}));
  return (s[which] ??= surface(`surface ${which}`, scene, { world: which === "world" }));
}

export const kindNumber = (k: Kind): number => KINDS.indexOf(k) / 16;

/** Paints a whole mesh and says what it's made of. */
export function tint(m: Mesh, color: string, kind: Kind): void {
  const c = Color3.FromHexString(color);
  const colors = new Float32Array(m.getTotalVertices() * 4);
  for (let i = 0; i < colors.length; i += 4) colors.set([c.r, c.g, c.b, kindNumber(kind)], i);
  m.setVerticesData(VertexBuffer.ColorKind, colors);
  m.hasVertexAlpha = false;
}

/** A guess from the color alone. Places say so themselves where this is wrong. */
export function kindOf(color: string): Kind {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  const [high, low] = [Math.max(r, g, b), Math.min(r, g, b)];
  const strong = high === 0 ? 0 : (high - low) / high;
  const isBrown = r > g && g > b && (g - b) / (r - b + 1e-6) > 0.22 && (g - b) / (r - b + 1e-6) < 0.75;
  if (isBrown && strong > 0.3 && high < 0.72) return "wood";
  if (strong < 0.2) return high > 0.72 ? "smooth" : "metal";
  return "paint";
}
