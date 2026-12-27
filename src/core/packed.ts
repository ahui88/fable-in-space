// PACKED — reads our own zipped model files (written by scripts/ship-interior/ and scripts/sword/).

import { dataUrlBytes } from "./dataUrl";

/** The file is zipped: a third of the size. */
export async function unpack(from: string): Promise<ArrayBuffer> {
  const inside = dataUrlBytes(from);
  const answer = inside ? null : await fetch(from);
  if (answer && !answer.ok) throw new Error(`${from}: ${answer.status}`);
  const stream = new Blob([inside ?? (await (answer as Response).arrayBuffer())]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).arrayBuffer();
}
