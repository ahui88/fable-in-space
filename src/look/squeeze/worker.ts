// The packing itself, away from the game: a big picture takes most of a second.
import { half, packAll, type Kind } from "./blocks";

/** @param picture any size · @param metal its red becomes the first one's alpha · @param flip upside down, as WebGL likes some pictures */
export interface Job { id: number; kind: Kind; picture: ImageBitmap; metal: ImageBitmap | null; zeroAlpha: boolean; flip: boolean; smaller: boolean }
export interface Done { id: number; wide: number; high: number; levels: Uint8Array[] | null }

let gl: WebGL2RenderingContext | null | undefined;
/** The exact numbers in a picture. An ordinary canvas forgets the color of see-through pixels, and hair needs it. */
function read(p: ImageBitmap): Uint8Array {
  gl ??= new OffscreenCanvas(1, 1).getContext("webgl2");
  if (!gl) throw new Error("no WebGL in here");
  const [t, f] = [gl.createTexture(), gl.createFramebuffer()];
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  const out = new Uint8Array(p.width * p.height * 4);
  gl.readPixels(0, 0, p.width, p.height, gl.RGBA, gl.UNSIGNED_BYTE, out);
  const wrong = gl.getError();
  gl.deleteFramebuffer(f);
  gl.deleteTexture(t);
  if (wrong || gl.isContextLost()) {
    if (gl.isContextLost()) gl = undefined;
    throw new Error("couldn't read a picture");
  }
  return out;
}

function upsideDown(p: Uint8Array, wide: number, high: number): Uint8Array {
  const [out, row] = [new Uint8Array(p.length), wide * 4];
  for (let y = 0; y < high; y++) out.set(p.subarray(y * row, (y + 1) * row), (high - 1 - y) * row);
  return out;
}

self.onmessage = ({ data }: MessageEvent<Job>) => {
  const { id, kind, picture, metal, zeroAlpha, flip, smaller } = data;
  let [wide, high] = [picture.width, picture.height];
  let levels: Uint8Array[] | null = null;
  try {
    let p = read(picture);
    if (metal || zeroAlpha) {
      const m = metal && read(metal);
      for (let i = 0; i < p.length; i += 4) p[i + 3] = m ? m[i] : 0;
    }
    if (flip) p = upsideDown(p, wide, high);
    if (smaller) [p, wide, high] = [half(p, wide, high), wide >> 1, high >> 1];
    levels = packAll(kind, p, wide, high);
  } catch { /* the game knows another way */ }
  picture.close();
  metal?.close();
  (self as unknown as Worker).postMessage({ id, wide, high, levels } satisfies Done, (levels ?? []).map((l) => l.buffer as ArrayBuffer));
};
