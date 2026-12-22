import * as THREE from "three";

/**
 * A float copy of a geometry. Compressed GLBs store positions as normalized integers and undo that through the
 * node's transform; baking the transform into the raw attribute would clamp it, so copy to floats first.
 */
export function floatCopy(src: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(src.attributes)) {
    const a = attr as THREE.BufferAttribute;
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c);
    g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  if (src.index) g.setIndex(src.index.clone());
  for (const grp of src.groups) g.addGroup(grp.start, grp.count, grp.materialIndex);
  return g;
}

/**
 * Every mesh in a loaded model as plain geometry in the model's own space (transforms baked in), with its role: the
 * Blender material's name, kept on the mesh the first time it is seen (a material swap would hide it on a rerun).
 */
export function bakedParts(scene: THREE.Object3D) {
  const out: { geometry: THREE.BufferGeometry; role: string }[] = [];
  scene.updateWorldMatrix(true, true);
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = floatCopy(o.geometry as THREE.BufferGeometry);
    g.applyMatrix4(o.matrixWorld);
    if (!g.attributes.normal) g.computeVertexNormals();
    const role: string = (o.userData.role ??= (o.material as THREE.Material).name || "Part");
    out.push({ geometry: g, role });
  });
  return out;
}
