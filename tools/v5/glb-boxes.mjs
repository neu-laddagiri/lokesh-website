// The box of every top-level Part_ group in a GLB, in the model's own space: node tools/v5/glb-boxes.mjs <file.glb>
import { NodeIO, getBounds } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
for (const file of process.argv.slice(2)) {
  const doc = await io.read(file);
  for (const node of doc.getRoot().listNodes()) {
    if (!/^(Part|Anchor)_|Group$|^LidHinge$/.test(node.getName())) continue;
    const b = getBounds(node);
    const f = (v) => v.map((n) => n.toFixed(2)).join(" ");
    console.log(node.getName().padEnd(22), Number.isFinite(b.min[0]) ? `${f(b.min)}  |  ${f(b.max)}` : `at ${f(node.getWorldTranslation())}`);
  }
}
