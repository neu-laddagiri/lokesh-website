import type * as THREE from "three";

/*
 * Per renderer: the warm-ups still running (its canvas draws nothing until they are done), how to ask it for a frame,
 * and the contact shadows' materials, for the warm-up to compile. Its own module so the stage and the contact shadows
 * can share it.
 */

const held = new WeakMap<THREE.WebGLRenderer, number>();
const wake = new WeakMap<THREE.WebGLRenderer, () => void>();
const contact = new WeakMap<THREE.WebGLRenderer, { depth: THREE.Material; blur: THREE.Material[] }>();

/**
 * Holds a canvas's frames until `work` settles. A scene that arrives after its canvas (its model and fonts load
 * first) compiles its shaders off the main thread (warmUp); a frame drawn before they are linked would wait for them,
 * on a phone a stall of several hundred milliseconds in the middle of the scroll. Returns `work`.
 */
export function holdFrames<T>(gl: THREE.WebGLRenderer, work: Promise<T>): Promise<T> {
  held.set(gl, (held.get(gl) ?? 0) + 1);
  let out = false;
  const release = () => {
    if (out) return;
    out = true;
    clearTimeout(cap);
    held.set(gl, Math.max(0, (held.get(gl) ?? 1) - 1));
    wake.get(gl)?.();
  };
  // Never longer than this, whatever happens to the work (a lost context, say): a still canvas is worse than a stall.
  const cap = setTimeout(release, 6000);
  work.then(release, release);
  return work;
}

/** Whether the canvas is holding its frames (nothing should draw). */
export function framesHeld(gl: THREE.WebGLRenderer) {
  return (held.get(gl) ?? 0) > 0;
}

/** How a released hold asks the canvas for a frame (set by the canvas). */
export function setWake(gl: THREE.WebGLRenderer, fn: () => void) {
  wake.set(gl, fn);
}

/** The contact shadows hand over their materials, so the warm-up compiles them too. Returns the cleanup. */
export function registerContactKit(gl: THREE.WebGLRenderer, depth: THREE.Material, blur: THREE.Material[]) {
  const kit = { depth, blur };
  contact.set(gl, kit);
  return () => {
    if (contact.get(gl) === kit) contact.delete(gl);
  };
}

export function contactKit(gl: THREE.WebGLRenderer) {
  return contact.get(gl) ?? null;
}
