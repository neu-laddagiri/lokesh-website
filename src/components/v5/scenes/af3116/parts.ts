import * as THREE from "three";
import { useEffect, useRef } from "react";
import { printTexture } from "@/components/v4/desk/kit/materials";

/**
 * A print for the kit's own UVs (glTF: v runs down the image). Give it a canvas at its final size: three allocates a
 * texture's storage once, so a print that later grew would not upload.
 */
export function glTFPrint(canvas: HTMLCanvasElement, gl: THREE.WebGLRenderer) {
  const t = printTexture(canvas, gl);
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}

/** A flat print (a plane) showing one cell of an atlas w x h pixels: `cw` x `ch` centimetres, facing +z, centred. */
export function decal(cw: number, ch: number, cell: readonly [number, number, number, number], aw: number, ah: number) {
  const g = new THREE.PlaneGeometry(cw, ch);
  const [x, y, w, h] = cell;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // The atlas canvas has its top at v = 1 (three's default flipY).
  const u0 = x / aw;
  const u1 = (x + w) / aw;
  const v0 = 1 - (y + h) / ah;
  const v1 = 1 - y / ah;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  uv.needsUpdate = true;
  return g;
}

/** Ink on a face: a print that sits a hair off the surface without fighting it. */
export function inkMaterial(map: THREE.Texture, roughness: number) {
  return new THREE.MeshStandardMaterial({ map, roughness, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}

type Disposable = { dispose: () => void };

/** Disposes every geometry, material and texture found among the values of the given objects (and arrays of them). */
export function disposeAll(...groups: readonly object[]) {
  const seen = new Set<Disposable>();
  const visit = (v: unknown) => {
    if (!v || typeof v !== "object") return;
    if (Array.isArray(v)) return v.forEach(visit);
    if (v instanceof THREE.BufferGeometry || v instanceof THREE.Material || v instanceof THREE.Texture) seen.add(v);
  };
  for (const g of groups) Object.values(g).forEach(visit);
  for (const d of seen) d.dispose();
}

/**
 * Disposes a set of GPU things a tick after unmount, and not at all if the same set mounts again at once (React's
 * development double mount): the scene compiles and uploads them off the main thread, and a disposed one would
 * break that.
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
