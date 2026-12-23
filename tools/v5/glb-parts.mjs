// Mesh primitives (draw calls) per top-level Part_ group in a GLB.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
for (const file of process.argv.slice(2)) {
  const doc = await io.read(file);
  const counts = new Map();
  let total = 0;
  const walk = (node, group) => {
    const name = node.getName();
    const g = /^Part_|Group$|^LidHinge$/.test(name) ? name : group;
    const mesh = node.getMesh();
    if (mesh) {
      const n = mesh.listPrimitives().length;
      counts.set(g, (counts.get(g) ?? 0) + n);
      total += n;
    }
    for (const c of node.listChildren()) walk(c, g);
  };
  for (const scene of doc.getRoot().listScenes()) for (const n of scene.listChildren()) walk(n, "(root)");
  console.log(`== ${file}: ${total} primitives`);
  for (const [k, v] of [...counts].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`  ${String(v).padStart(4)}  ${k}`);
}
