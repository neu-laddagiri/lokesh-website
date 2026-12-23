import type * as THREE from "three";
import { letDraw } from "./in-view";

/*
 * Per renderer: the warm-ups still running (its canvas draws nothing until they are done), how to ask it for a frame,
 * and the contact shadows: their materials, for the warm-up to compile, and how to draw them. Its own module so the
 * stage and the contact shadows can share it.
 */

const held = new WeakMap<THREE.WebGLRenderer, number>();
const wake = new WeakMap<THREE.WebGLRenderer, () => void>();
const contact = new WeakMap<THREE.WebGLRenderer, ContactKit>();
/** How many holds there are on the whole page. */
let holds = 0;
/** The canvases made, or about to be (canvasDue), that have drawn nothing yet, and since when. */
const blank = new Map<object, number>();
/** One that has not drawn by now (ms) is not waited for any more. */
const PATIENCE = 5000;

export type ContactKit = {
  depth: THREE.Material;
  blur: THREE.Material[];
  /** Draws the shadows into their target. The scene's matrices must be up to date. */
  draw: () => void;
  /** Whether the target holds a drawing yet. */
  drawn: boolean;
};

/**
 * Holds a canvas's frames until `work` settles. A scene that arrives after its canvas (its model and fonts load
 * first) compiles its shaders off the main thread (warmUp); a frame drawn before they are linked would wait for them,
 * on a phone a stall of several hundred milliseconds in the middle of the scroll. Returns `work`.
 */
export function holdFrames<T>(gl: THREE.WebGLRenderer, work: Promise<T>): Promise<T> {
  held.set(gl, (held.get(gl) ?? 0) + 1);
  holds++;
  let out = false;
  const release = () => {
    if (out) return;
    out = true;
    clearTimeout(cap);
    held.set(gl, Math.max(0, (held.get(gl) ?? 1) - 1));
    holds--;
    // What has just been compiled goes to the GPU with the next frame, seen or not.
    letDraw(gl);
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

/** A canvas has been made: it is being set up until `canvasDrew`. */
export function canvasMade(gl: THREE.WebGLRenderer) {
  blank.set(gl, performance.now());
}

/** One is about to be made and should have the machine to itself: it counts as being set up already. Returns the call that takes it back. */
export function canvasDue() {
  const key = {};
  blank.set(key, performance.now());
  return () => {
    blank.delete(key);
  };
}

/** It has drawn its first frame, or it has gone. */
export function canvasDrew(gl: THREE.WebGLRenderer) {
  blank.delete(gl);
}

/** Whether some canvas on the page is being set up. The next one waits for it (whenPaused), so each has the graphics chip to itself. */
export function settingUp() {
  if (holds > 0) return true;
  const now = performance.now();
  for (const [key, since] of blank) if (now - since > PATIENCE) blank.delete(key);
  return blank.size > 0;
}

/** How a released hold asks the canvas for a frame (set by the canvas). */
export function setWake(gl: THREE.WebGLRenderer, fn: () => void) {
  wake.set(gl, fn);
}

/** The contact shadows hand themselves over: the warm-up compiles their materials, the canvas draws them. Returns the cleanup. */
export function registerContactKit(gl: THREE.WebGLRenderer, depth: THREE.Material, blur: THREE.Material[], draw: () => void) {
  const kit: ContactKit = { depth, blur, draw, drawn: false };
  contact.set(gl, kit);
  return () => {
    if (contact.get(gl) === kit) contact.delete(gl);
  };
}

export function contactKit(gl: THREE.WebGLRenderer) {
  return contact.get(gl) ?? null;
}
