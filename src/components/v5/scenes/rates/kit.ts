import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import { floatCopy } from "@/components/v5/kit/gltf";

export const KIT = "/v5/models/rates-kit.glb";

type Part = { geometry: THREE.BufferGeometry; role: string }[];
export type Kit = Map<string, Part>;

/** Every Proto_ part of the kit at its true size (cm), one geometry per material role (tools/blender/v5/build_rates.py). */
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
  useLease(parts, disposeKit);
  return parts;
}

function disposeKit(kit: object) {
  (kit as Kit).forEach((part) => part.forEach((p) => p.geometry.dispose()));
}

type Disposable = { dispose: () => void };

/** Disposes every geometry, material and texture found among the values of the given object (and arrays of them). */
export function disposeAll(group: object) {
  const seen = new Set<Disposable>();
  const visit = (v: unknown) => {
    if (!v || typeof v !== "object") return;
    if (Array.isArray(v)) return v.forEach(visit);
    if (v instanceof THREE.BufferGeometry || v instanceof THREE.Material || v instanceof THREE.Texture) seen.add(v);
  };
  Object.values(group).forEach(visit);
  for (const d of seen) d.dispose();
}

/**
 * Disposes a set of GPU things a tick after unmount, and not at all if the same set mounts again at once (React's
 * development double mount): the scene compiles and uploads them off the main thread, and a disposed one would break
 * that.
 */
export function useLease(value: object, dispose: (v: object) => void = disposeAll) {
  const pending = useRef<{ of: object; timer: number } | null>(null);
  useEffect(() => {
    if (pending.current?.of === value) {
      window.clearTimeout(pending.current.timer);
      pending.current = null;
    }
    return () => {
      pending.current = { of: value, timer: window.setTimeout(() => dispose(value), 0) };
    };
  }, [value, dispose]);
}

/** A part's geometries, all of them or those of one role (a boolean can leave a part two geometries of one role). */
export function partGeometries(kit: Kit, name: string, role?: string) {
  const list = kit.get(name);
  if (!list) throw new Error(`rates kit: no ${name}`);
  const hits = role ? list.filter((p) => p.role === role) : list;
  if (!hits.length) throw new Error(`rates kit: ${name} has no ${role}`);
  return hits;
}

/** One geometry of a part for a role (the first). */
export const partGeometry = (kit: Kit, name: string, role?: string) => partGeometries(kit, name, role)[0].geometry;

useGLTF.preload(KIT, false, true);
