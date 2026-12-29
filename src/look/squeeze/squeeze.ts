// ─────────────────────────────────────────────────────────────────────────────
// SQUEEZE — pictures that take a quarter of the graphics card's memory.
//
// Our files are small (webp), but a graphics card can't read those: it unpacks them, and one
// face becomes 21 MB. This packs them again the way the card likes it (blocks.ts), in the
// background, while the game loads. So the download stays as small as it was.
//
// Every caller must have another way: where the browser or the card can't do this, or
// something goes wrong, the answer is null and the picture goes in the ordinary way.
// ─────────────────────────────────────────────────────────────────────────────

import { Texture, type Scene } from "../../core/babylon";
import { InternalTexture, InternalTextureSource, type AbstractEngine, type BaseTexture } from "../../core/babylonModels";
import type { Kind } from "./blocks";
import type { Done, Job } from "./worker";
import PackWorker from "./worker?worker&inline";

export interface Packed { kind: Kind; wide: number; high: number; levels: Uint8Array[] }
interface Extras { metal?: ImageBitmap | null; zeroAlpha?: boolean; flip?: boolean; smaller?: boolean }

const FORMAT: Record<Kind, number> = { bc7: 0x8e8c, astc: 0x93b0 };
/** Switched off with ?plain in the address: to compare. */
const isOff = /[?&]plain\b/.test(globalThis.location?.search ?? "");

export function kindFor(engine: AbstractEngine): Kind | null {
  if (isOff || typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return null;
  const { bptc, astc } = engine.getCaps() as { bptc?: unknown; astc?: unknown };
  return bptc ? "bc7" : astc ? "astc" : null;
}

// ── The packers ──────────────────────────────────────────────────────────────
interface Packer { worker: Worker; done: ((d: Done | null) => void) | null }
const packers: Packer[] = [];
const queue: ((p: Packer | null) => void)[] = [];
let isBroken = false;
let jobs = 0;
const MOST = Math.max(1, Math.min(3, (globalThis.navigator?.hardwareConcurrency ?? 2) - 1));

function free(): Promise<Packer | null> {
  if (isBroken) return Promise.resolve(null);
  const idle = packers.find((p) => !p.done);
  if (idle) {
    idle.done = () => {}; // taken
    return Promise.resolve(idle);
  }
  if (packers.length < MOST) {
    try {
      const p: Packer = { worker: new PackWorker(), done: () => {} };
      p.worker.onmessage = ({ data }: MessageEvent<Done>) => p.done?.(data);
      p.worker.onerror = () => {
        isBroken = true;
        p.done?.(null);
        for (const next of queue.splice(0)) next(null);
      };
      packers.push(p);
      return Promise.resolve(p);
    } catch {
      isBroken = true;
      return Promise.resolve(null);
    }
  }
  return new Promise((go) => queue.push(go));
}
function release(p: Packer): void {
  p.done = null;
  const next = queue.shift();
  if (!next) return;
  p.done = () => {};
  next(p);
}

/**
 * @param open opens the picture, only when it's its turn: unpacked, all of them at once would fill the memory
 * @returns null: do it the ordinary way
 */
export async function squeeze(kind: Kind | null, open: () => Promise<{ picture: ImageBitmap } & Extras>): Promise<Packed | null> {
  if (!kind) return null;
  const packer = await free();
  if (!packer) return null;
  try {
    const { picture, metal = null, zeroAlpha = false, flip = false, smaller = false } = await open();
    const id = ++jobs;
    const done = await new Promise<Done | null>((go) => {
      const late = setTimeout(() => go(null), 30000);
      packer.done = (d) => {
        if (d && d.id !== id) return;
        clearTimeout(late);
        go(d);
      };
      packer.worker.postMessage({ id, kind, picture, metal, zeroAlpha, flip, smaller } satisfies Job, metal ? [picture, metal] : [picture]);
    });
    return done?.levels ? { kind, wide: done.wide, high: done.high, levels: done.levels } : null;
  } finally {
    release(packer);
  }
}

// ── Onto the card ────────────────────────────────────────────────────────────
type Inside = { _gl: WebGL2RenderingContext; _createHardwareTexture(): InternalTexture["_hardwareTexture"]; _bindTextureDirectly(target: number, t: InternalTexture | null, force?: boolean): boolean; _internalTexturesCache: InternalTexture[]; updateTextureSamplingMode(mode: number, t: InternalTexture, mipMaps?: boolean): void };

function blank(scene: Scene, wide: number, high: number, depth: number): { t: InternalTexture; e: Inside } {
  const e = scene.getEngine() as unknown as Inside;
  const t = new InternalTexture(scene.getEngine(), InternalTextureSource.Unknown);
  t._hardwareTexture = e._createHardwareTexture();
  t.baseWidth = t.width = wide;
  t.baseHeight = t.height = high;
  t.baseDepth = t.depth = depth;
  t.is2DArray = depth > 0;
  t.generateMipMaps = true;
  t.useMipMaps = true;
  t.type = 0;
  t.format = 5;
  t.label = "squeezed";
  e._internalTexturesCache.push(t);
  return { t, e };
}

/** Puts it where this texture's picture was. */
export function show(texture: BaseTexture, p: Packed, scene: Scene): void {
  const { t, e } = blank(scene, p.wide, p.high, 0);
  const gl = e._gl;
  t.invertY = false;
  e._bindTextureDirectly(gl.TEXTURE_2D, t, true);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  p.levels.forEach((l, i) => gl.compressedTexImage2D(gl.TEXTURE_2D, i, FORMAT[p.kind], Math.max(1, p.wide >> i), Math.max(1, p.high >> i), 0, l));
  e._bindTextureDirectly(gl.TEXTURE_2D, null);
  swap(texture, t, e);
}

/** The same for a stack of pictures, all of one size. */
export function showStack(texture: BaseTexture, layers: Packed[], scene: Scene): void {
  const [{ kind, wide, high, levels }] = layers;
  const { t, e } = blank(scene, wide, high, layers.length);
  const gl = e._gl;
  e._bindTextureDirectly(gl.TEXTURE_2D_ARRAY, t, true);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels.length, FORMAT[kind], wide, high, layers.length);
  layers.forEach((p, k) => p.levels.forEach((l, i) => gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, i, 0, 0, k, Math.max(1, wide >> i), Math.max(1, high >> i), 1, FORMAT[kind], l)));
  e._bindTextureDirectly(gl.TEXTURE_2D_ARRAY, null);
  swap(texture, t, e);
}

function swap(texture: BaseTexture, t: InternalTexture, e: Inside): void {
  const old = texture._texture;
  t.samplingMode = -1;
  e.updateTextureSamplingMode(Texture.TRILINEAR_SAMPLINGMODE, t, false); // "true" would draw the smaller sizes anew, and a packed picture brings its own
  t.isReady = true;
  texture._texture = t;
  old?.dispose();
  (texture as unknown as { _markAllSubMeshesAsTexturesDirty(): void })._markAllSubMeshesAsTexturesDirty();
}

// ── One picture from a file ──────────────────────────────────────────────────
const again = new Map<AbstractEngine, Set<() => void>>();
/** After a reset of the graphics card: everything here has to be done once more. */
export function afterReset(scene: Scene, redo: () => void): () => void {
  const engine = scene.getEngine();
  let all = again.get(engine);
  if (!all) {
    all = new Set();
    again.set(engine, all);
    const each = all;
    engine.onContextRestoredObservable.add(() => each.forEach((f) => f()));
  }
  all.add(redo);
  return () => void all.delete(redo);
}

const plain = { premultiplyAlpha: "none", colorSpaceConversion: "none" } as const;
export async function openPicture(url: string): Promise<ImageBitmap> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return createImageBitmap(image, plain);
}

/**
 * A picture for a material, like `new Texture(url)`, only smaller in memory.
 * @param flip as Babylon does with pictures from files, unless told otherwise
 */
export function smallTexture(url: string, scene: Scene, { flip = true, smooth = true, onLoad = () => {}, onError = () => {} }: { flip?: boolean; smooth?: boolean; onLoad?: () => void; onError?: (message: string) => void } = {}): Texture {
  const kind = smooth ? kindFor(scene.getEngine()) : null;
  const ordinary = () => new Texture(url, scene, { invertY: flip, samplingMode: Texture.TRILINEAR_SAMPLINGMODE, onLoad, onError: (m) => onError(m ?? url) });
  if (!kind) return ordinary();
  const t = new Texture(null, scene, false, flip);
  t.name = url;
  const load = async () => {
    const p = await squeeze(kind, async () => ({ picture: await openPicture(url), flip })).catch(() => null);
    if ((t as unknown as { _isGone?: boolean })._isGone) return;
    if (p) {
      show(t, p, scene);
      onLoad();
    } else t.updateURL(url, null, onLoad);
  };
  const forget = afterReset(scene, () => void load());
  t.onDisposeObservable.addOnce(() => {
    (t as unknown as { _isGone?: boolean })._isGone = true;
    forget();
  });
  void load();
  return t;
}
