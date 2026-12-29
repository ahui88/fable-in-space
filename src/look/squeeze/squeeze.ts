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
import { dataUrlBytes } from "../../core/dataUrl";
import type { Kind } from "./blocks";
import type { Done, Job } from "./worker";
import PackWorker from "./worker?worker&inline";

export interface Packed { kind: Kind; wide: number; high: number; levels: Uint8Array[] }
/** What to pack: files, or their addresses. The rest as in worker.ts. */
export interface Order { file: string | Blob; size?: number; metal?: string | Blob | null; zeroAlpha?: boolean; flip?: boolean; turn?: Turn; isWanted?: () => boolean }

const FORMAT: Record<Kind, number> = { bc7: 0x8e8c, astc: 0x93b0 };
/** Switched off with ?plain in the address: to compare. */
const isOff = /[?&]plain\b/.test(globalThis.location?.search ?? "");

export function kindFor(engine: AbstractEngine): Kind | null {
  if (isOff || typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return null;
  const { bptc, astc } = engine.getCaps() as { bptc?: unknown; astc?: unknown };
  return bptc ? "bc7" : astc ? "astc" : null;
}

// ── The packers ──────────────────────────────────────────────────────────────
/** Who goes first: the hero and what is in the hand, then buildings, then everybody else. */
export type Turn = 0 | 1 | 2;
export const TURN = { hero: 0, place: 1, others: 2 } as const;

interface Packer { worker: Worker; open: Map<number, (d: Done | null) => void> }
interface Waiting { order: Order; kind: Kind; turn: Turn; go: (d: Done | null) => void }
const packers: Packer[] = [];
const queue: Waiting[] = [];
let isBroken = false;
let jobs = 0;
const MOST = Math.max(1, Math.min(4, (globalThis.navigator?.hardwareConcurrency ?? 2) - 1));
/** One it works on, one that's ready: so it never waits for the game's next frame. */
const EACH = 2;
/** Seconds after which we stop hoping. */
const PATIENCE = 90;

function giveUp(): void {
  isBroken = true;
  for (const p of packers) for (const go of p.open.values()) go(null);
  for (const w of queue.splice(0)) w.go(null);
}
function hire(): Packer {
  const p: Packer = { worker: new PackWorker(), open: new Map() };
  p.worker.onmessage = ({ data }: MessageEvent<Done>) => p.open.get(data.id)?.(data);
  p.worker.onerror = giveUp;
  packers.push(p);
  return p;
}
const filesOf = async (from: string | Blob): Promise<Blob> => {
  if (typeof from !== "string") return from;
  const bytes = dataUrlBytes(from);
  if (bytes) return new Blob([bytes as BlobPart]);
  const answer = await fetch(from);
  if (!answer.ok) throw new Error(`${from}: ${answer.status}`);
  return answer.blob();
};

function handOut(): void {
  while (queue.length > 0 && !isBroken) {
    let p = packers.reduce<Packer | null>((best, x) => (!best || x.open.size < best.open.size ? x : best), null);
    if ((!p || p.open.size > 0) && packers.length < MOST) {
      try {
        p = hire();
      } catch {
        return giveUp();
      }
    }
    if (!p || p.open.size >= EACH) return;
    const { order, kind, go } = queue.shift() as Waiting;
    if (order.isWanted?.() === false) {
      go(null);
      continue;
    }
    const [id, packer] = [++jobs, p];
    const late = setTimeout(() => answer(null), PATIENCE * 1000);
    const answer = (d: Done | null) => {
      if (!packer.open.delete(id)) return;
      clearTimeout(late);
      go(d);
      handOut();
    };
    packer.open.set(id, answer);
    Promise.all([filesOf(order.file), order.metal ? filesOf(order.metal) : null]).then(
      ([file, metal]) => packer.worker.postMessage({ id, kind, file, size: order.size ?? 99999, metal, zeroAlpha: order.zeroAlpha ?? false, flip: order.flip ?? false } satisfies Job),
      () => answer(null),
    );
  }
}

/** @returns null: do it the ordinary way */
export async function squeeze(kind: Kind | null, order: Order): Promise<Packed | null> {
  if (!kind || isBroken) return null;
  const done = await new Promise<Done | null>((go) => {
    const turn = order.turn ?? TURN.others;
    const before = queue.findIndex((q) => q.turn > turn);
    queue.splice(before < 0 ? queue.length : before, 0, { order, kind, turn, go });
    handOut();
  });
  return done?.levels ? { kind, wide: done.wide, high: done.high, levels: done.levels } : null;
}

// ── Onto the card ────────────────────────────────────────────────────────────
type Inside = { _gl: WebGL2RenderingContext; _createHardwareTexture(): InternalTexture["_hardwareTexture"]; _bindTextureDirectly(target: number, t: InternalTexture | null, force?: boolean): boolean; _internalTexturesCache: InternalTexture[]; updateTextureSamplingMode(mode: number, t: InternalTexture, mipMaps?: boolean): void };

/** Everything of ours that's on a card. After a reset none of it exists anymore. */
const onCard = new Map<unknown, Set<InternalTexture>>();
function forgetCard(engine: AbstractEngine): void {
  const cache = (engine as unknown as Inside)._internalTexturesCache;
  for (const t of onCard.get(engine) ?? []) {
    t._hardwareTexture = null;
    t.isReady = false; // so nobody draws with it until it's packed again
    const i = cache.indexOf(t);
    if (i >= 0) cache.splice(i, 1);
  }
  onCard.delete(engine);
}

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
  const ours = onCard.get(e) ?? new Set();
  onCard.set(e, ours.add(t));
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
  if (!old) return retouch(texture);
  onCard.get(e)?.delete(old);
  if (old._hardwareTexture) old.dispose();
  retouch(texture);
}
function retouch(texture: BaseTexture): void {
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
    engine.onContextRestoredObservable.add(() => {
      forgetCard(engine);
      each.forEach((f) => f());
    });
  }
  all.add(redo);
  return () => void all.delete(redo);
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
    const p = await squeeze(kind, { file: url, flip, turn: TURN.hero });
    if ((t as unknown as { _isGone?: boolean })._isGone) return;
    if (p) {
      show(t, p, scene);
      onLoad();
    } else t.updateURL(url, null, onLoad);
  };
  const forget = afterReset(scene, () => void load());
  t.onDisposeObservable.addOnce(() => {
    if (t._texture) onCard.get(scene.getEngine())?.delete(t._texture);
    (t as unknown as { _isGone?: boolean })._isGone = true;
    forget();
  });
  void load();
  return t;
}
