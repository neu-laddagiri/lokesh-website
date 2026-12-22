// Compresses a Blender GLB for the site: weld, reorder, quantize, then meshopt (EXT_meshopt_compression).
//   node tools/v5/compress.mjs <in.glb> <out.glb>
// The site loads these with useGLTF(url, false, true) (MeshoptDecoder).
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, quantize, reorder, weld } from "@gltf-transform/functions";
import fs from "node:fs";
import path from "node:path";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error("usage: node tools/v5/compress.mjs <in.glb> <out.glb>");
  process.exit(1);
}
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
const doc = await io.read(input);
await doc.transform(
  prune({ keepAttributes: true, keepLeaves: true }),
  dedup(),
  weld(),
  reorder({ encoder: MeshoptEncoder }),
  quantize({ quantizePosition: 16, quantizeTexcoord: 14 }),
  meshopt({ encoder: MeshoptEncoder, level: "high" }),
);
fs.mkdirSync(path.dirname(output), { recursive: true });
await io.write(output, doc);
const a = fs.statSync(input).size, b = fs.statSync(output).size;
console.log(`${path.basename(input)}: ${(a / 1024).toFixed(0)} KB -> ${(b / 1024).toFixed(0)} KB`);
