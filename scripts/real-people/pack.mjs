// Smaller numbers, same people. Usage: node pack.mjs <folder>   (npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions)
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, quantize, sparse } from "@gltf-transform/functions";
import fs from "node:fs";
import zlib from "node:zlib";
const dir = process.argv[2];
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".raw.glb"))) {
  const doc = await io.read(`${dir}/${f}`);
  await doc.transform(dedup({ propertyTypes: ["Accessor"] }), prune({ keepAttributes: true, keepLeaves: true }), quantize({ pattern: /^(NORMAL|TEXCOORD_\d|WEIGHTS_\d|JOINTS_\d)$/, patternTargets: /^NONE$/, quantizeNormal: 8, quantizeTexcoord: 14, quantizeWeight: 8 }), sparse({ ratio: 0.5 }));
  fs.writeFileSync(`${dir}/${f.replace(".raw.glb", ".bin")}`, zlib.gzipSync(await io.writeBinary(doc), { level: 9 }));
  fs.unlinkSync(`${dir}/${f}`);
}
