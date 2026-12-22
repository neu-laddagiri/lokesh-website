import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import { metal, plastic } from "@/components/v4/desk/kit/materials";

export const KIT = "/v5/models/shms-kit.glb";

export type Part = { geometry: THREE.BufferGeometry; role: string }[];

/**
 * A copy of a geometry with plain float attributes. The compressed kit stores positions as normalized 16-bit integers
 * and dequantizes them through each node's transform; baking that transform into the integers would clamp them.
 */
function floatCopy(src: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(src.attributes)) {
    const a = attr as THREE.BufferAttribute;
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c);
    g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  if (src.index) g.setIndex(src.index.clone());
  return g;
}

/**
 * The Blender kit (tools/blender/v5/build_shms.py) as plain geometry by part name: each part's primitives with their
 * role, baked to where Blender put them (plan parts in plan coordinates, board parts in board coordinates, small parts
 * at the origin). A multi-material part loads as a group Proto_X with child meshes Proto_X_1, Proto_X_2...
 */
export function useShmsKit() {
  const { scene } = useGLTF(KIT, false, true);
  const parts = useMemo(() => {
    const out = new Map<string, Part>();
    scene.updateWorldMatrix(true, true);
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      let node: THREE.Object3D | null = o;
      while (node && !/^(Proto|Print)_[A-Za-z]+$/.test(node.name)) node = node.parent;
      if (!node) return;
      const g = floatCopy(o.geometry as THREE.BufferGeometry);
      g.applyMatrix4(o.matrixWorld);
      if (!g.attributes.normal) g.computeVertexNormals();
      g.computeBoundingSphere();
      const role: string = (o.userData.role ??= (o.material as THREE.Material).name || "Card");
      const list = out.get(node.name) ?? [];
      list.push({ geometry: g, role });
      out.set(node.name, list);
    });
    return out;
  }, [scene]);
  useEffect(() => () => parts.forEach((part) => part.forEach((p) => p.geometry.dispose())), [parts]);
  return parts;
}

/** Birch ply: faint darker veneer lines on the sides, every 1.5 mm up. */
function withPlies(m: THREE.MeshStandardMaterial) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPlyPos;\nvarying vec3 vPlyNormal;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvPlyPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvPlyNormal = normalize(mat3(modelMatrix) * objectNormal);",
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPlyPos;\nvarying vec3 vPlyNormal;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        if (abs(vPlyNormal.y) < 0.5) {
          float l = fract(vPlyPos.y / 0.15);
          float glue = smoothstep(0.82, 0.9, l) * (1.0 - smoothstep(0.94, 1.0, l));
          diffuseColor.rgb *= 1.0 - 0.2 * glue;
        }`,
      );
  };
  m.customProgramCacheKey = () => "shms-ply";
  return m;
}

/** Materials by the kit's role names. */
export function useRoles() {
  const roles = useMemo(() => {
    const card = (color: string, roughness = 0.86) => new THREE.MeshStandardMaterial({ color, roughness });
    return {
      Ply: withPlies(card("#d7bc8f", 0.74)),
      Card: card("#eeeae1"),
      Wall: card("#f8f7f3", 0.8),
      // Clear acetate in the window openings.
      Glass: new THREE.MeshPhysicalMaterial({ color: "#d4e3e8", roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.42, depthWrite: false }),
      Graphite: new THREE.MeshStandardMaterial({ color: "#4b4f56", roughness: 0.5, metalness: 0.3 }),
      Metal: metal("#c4c7cb", 0.3),
      Accent: plastic("#ffd21f"),
      Red: plastic("#c81d17"),
    };
  }, []);
  useEffect(() => () => Object.values(roles).forEach((m) => m.dispose()), [roles]);
  return roles;
}
export type Roles = ReturnType<typeof useRoles>;

export const roleOf = (roles: Roles, role: string) => roles[role as keyof Roles] ?? roles.Card;

useGLTF.preload(KIT, false, true);
