import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import { floatCopy } from "@/components/v5/kit/gltf";

export const KIT = "/v5/models/af3116-kit.glb";

type Part = { geometry: THREE.BufferGeometry; role: string }[];
export type Kit = Map<string, Part>;

/** Every Proto_ part of the kit at its true size (cm), one geometry per material role. */
export function useKit(): Kit {
  const { scene } = useGLTF(KIT, false, true);
  const parts = useMemo(() => {
    const out: Kit = new Map();
    scene.updateWorldMatrix(true, true);
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      // A part with several materials loads as a group Proto_X of meshes Proto_X_1...: walk up to the part.
      let proto: THREE.Object3D | null = o;
      while (proto && !/^Proto_[A-Za-z]+$/.test(proto.name)) proto = proto.parent;
      if (!proto) return;
      const g = floatCopy(o.geometry as THREE.BufferGeometry);
      g.applyMatrix4(o.matrixWorld);
      if (!g.attributes.normal) g.computeVertexNormals();
      g.computeBoundingSphere();
      const role: string = (o.userData.role ??= (o.material as THREE.Material).name);
      const list = out.get(proto.name) ?? [];
      list.push({ geometry: g, role });
      out.set(proto.name, list);
    });
    return out;
  }, [scene]);
  useEffect(() => () => parts.forEach((part) => part.forEach((p) => p.geometry.dispose())), [parts]);
  return parts;
}

/** One part's geometry for a role (the part's only geometry when it has one material). */
export function partGeometry(kit: Kit, name: string, role?: string) {
  const list = kit.get(name);
  if (!list) throw new Error(`af3116 kit: no ${name}`);
  const hit = role ? list.find((p) => p.role === role) : list[0];
  if (!hit) throw new Error(`af3116 kit: ${name} has no ${role}`);
  return hit.geometry;
}

useGLTF.preload(KIT, false, true);
