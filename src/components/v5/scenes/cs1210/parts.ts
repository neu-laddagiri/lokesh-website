import * as THREE from "three";
import { useEffect, useRef } from "react";
import { printTexture } from "@/components/v4/desk/kit/materials";
import type { Line } from "./paint";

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

/** Ink on a surface: a transparent print on a quad of its own, just above the surface. */
export function inkMaterial(map: THREE.Texture, roughness = 0.8) {
  // No polygon offset: the print's quad sits a little above its surface instead, so a sheet laid on top still hides it.
  return new THREE.MeshStandardMaterial({ map, roughness, transparent: true, depthWrite: false });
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

/* ---------------------------------------------------------------- typed lines */

/**
 * Lines typed onto a card: a quad for each, in the card's own frame (x across from its middle, y up from its bottom
 * edge, the face at z), mapped onto the card's print. A line's quad grows from its left edge as it is typed.
 */
export function typedGeometry(lines: readonly Line[], cardW: number, cardH: number, z: number) {
  const n = lines.length;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 12), 3));
  const normals = new Float32Array(n * 12);
  for (let i = 0; i < n * 4; i++) normals[i * 3 + 2] = 1;
  g.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 8), 2));
  const index: number[] = [];
  for (let i = 0; i < n; i++) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  g.setIndex(index);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, cardH / 2, z), Math.hypot(cardW, cardH));
  g.userData.typed = { lines, w: cardW, h: cardH, z, last: new Float32Array(n).fill(-1), lastW: new Float32Array(n) };
  return g;
}

/** Types each line as far as reveal(i) says (0 to 1); uploads only when something changed. */
export function setTyping(g: THREE.BufferGeometry, reveal: (i: number) => number) {
  const d = g.userData.typed as { lines: readonly Line[]; w: number; h: number; z: number; last: Float32Array; lastW: Float32Array };
  const pos = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  let changed = false;
  d.lines.forEach((l, i) => {
    const r = Math.min(1, Math.max(0, reveal(i)));
    // A line's width changes once, when it is measured in its font: that redraws it too.
    if (Math.abs(r - d.last[i]) < 1e-4 && d.lastW[i] === l.w) return;
    d.last[i] = r;
    d.lastW[i] = l.w;
    changed = true;
    const x0 = -d.w / 2 + l.x;
    const x1 = x0 + l.w * r;
    const yb = d.h - l.bottom;
    const yt = d.h - l.top;
    pos.setXYZ(i * 4, x0, yb, d.z);
    pos.setXYZ(i * 4 + 1, x1, yb, d.z);
    pos.setXYZ(i * 4 + 2, x1, yt, d.z);
    pos.setXYZ(i * 4 + 3, x0, yt, d.z);
    // The print's canvas has its top at v = 1 (three's own flipY for a canvas).
    const u0 = l.x / d.w;
    const u1 = (l.x + l.w * r) / d.w;
    const vb = 1 - l.bottom / d.h;
    const vt = 1 - l.top / d.h;
    uv.setXY(i * 4, u0, vb);
    uv.setXY(i * 4 + 1, u1, vb);
    uv.setXY(i * 4 + 2, u1, vt);
    uv.setXY(i * 4 + 3, u0, vt);
  });
  if (changed) {
    pos.needsUpdate = true;
    uv.needsUpdate = true;
  }
  return changed;
}

/**
 * A page's print, flat on top of a sheet (in the sheet's frame: x across from its centre, z down the page, the top at
 * height y), shown from the top of the page down to `r` of the way.
 */
export function pageGeometry(w: number, d: number, y: number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(8), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, y, 0), Math.hypot(w, d) / 2 + 0.5);
  g.userData.page = { w, d, y, last: -1 };
  setPage(g, 1);
  return g;
}

/** Shows the page's print down to `r` (0 to 1) of the way. */
export function setPage(g: THREE.BufferGeometry, r: number) {
  const d = g.userData.page as { w: number; d: number; y: number; last: number };
  const k = Math.min(1, Math.max(0, r));
  if (Math.abs(k - d.last) < 1e-4) return false;
  d.last = k;
  const pos = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const top = -d.d / 2;
  const bottom = top + d.d * k;
  // Far left, near left, near right, far right: facing up.
  pos.setXYZ(0, -d.w / 2, d.y, top);
  pos.setXYZ(1, -d.w / 2, d.y, bottom);
  pos.setXYZ(2, d.w / 2, d.y, bottom);
  pos.setXYZ(3, d.w / 2, d.y, top);
  uv.setXY(0, 0, 1);
  uv.setXY(1, 0, 1 - k);
  uv.setXY(2, 1, 1 - k);
  uv.setXY(3, 1, 1);
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  return true;
}
