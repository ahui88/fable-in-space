// The packing itself, away from the game: a big picture takes most of a second.
import { packAll, type Kind } from "./blocks";

/** A picture, still as the file it came in. size: no wider than that. metal: its red becomes the first one's alpha. flip: upside down, as WebGL likes some pictures. */
export interface Job { id: number; kind: Kind; file: Blob; size: number; metal: Blob | null; zeroAlpha: boolean; flip: boolean }
export interface Done { id: number; wide: number; high: number; levels: Uint8Array[] | null }

/**
 * The exact numbers in a picture. An ordinary canvas is the quick way, without bothering the graphics
 * card, but it forgets the color of see-through pixels, and hair needs that. Then the card has to help.
 */
function read(p: ImageBitmap): Uint8Array {
  const c = new OffscreenCanvas(p.width, p.height).getContext("2d", { willReadFrequently: true });
  if (c) {
    c.drawImage(p, 0, 0);
    const out = c.getImageData(0, 0, p.width, p.height).data;
    let i = 3;
    while (i < out.length && out[i] === 255) i += 4;
    if (i >= out.length) return new Uint8Array(out.buffer);
  }
  return readWithCard(p);
}

let gl: WebGL2RenderingContext | null | undefined;
function readWithCard(p: ImageBitmap): Uint8Array {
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

const exact = { premultiplyAlpha: "none", colorSpaceConversion: "none" } as const;
/** @param as exactly this big, so that it fits another picture */
async function open(file: Blob, size: number, as?: { wide: number; high: number }): Promise<{ p: Uint8Array; wide: number; high: number }> {
  let image = await createImageBitmap(file, exact);
  const goal = as ?? (image.width > size ? { wide: size, high: Math.round((size * image.height) / image.width) } : { wide: image.width, high: image.height });
  if (image.width !== goal.wide || image.height !== goal.high) {
    const before = image;
    image = await createImageBitmap(before, { ...exact, resizeWidth: goal.wide, resizeHeight: goal.high, resizeQuality: "high" });
    before.close();
  }
  const { width: wide, height: high } = image;
  const p = read(image);
  image.close();
  return { p, wide, high };
}

async function work({ id, kind, file, size, metal, zeroAlpha, flip }: Job): Promise<void> {
  let answer: Done = { id, wide: 0, high: 0, levels: null };
  try {
    const { p, wide, high } = await open(file, size);
    if (metal || zeroAlpha) {
      const m = metal && (await open(metal, size, { wide, high })).p; // often saved at half the size
      for (let i = 0; i < p.length; i += 4) p[i + 3] = m ? m[i] : 0;
    }
    answer = { id, wide, high, levels: packAll(kind, flip ? upsideDown(p, wide, high) : p, wide, high) };
  } catch { /* the game knows another way */ }
  (self as unknown as Worker).postMessage(answer, (answer.levels ?? []).map((l) => l.buffer as ArrayBuffer));
}

let last = Promise.resolve();
self.onmessage = ({ data }: MessageEvent<Job>) => {
  last = last.then(() => work(data)); // one after the other
};
