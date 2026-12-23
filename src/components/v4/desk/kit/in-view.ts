import type * as THREE from "three";

/*
 * Which canvases are on screen. Scenes mount a screen or so ahead and stay mounted, so a page has several canvases that
 * nobody can see. One of those still runs its scene when asked for a frame (its springs settle) but does not draw it.
 * It draws what it owes when it comes near the screen, or, so nothing new has to reach the GPU in the middle of a
 * scroll, once it has had no other frame to skip for a moment.
 *
 * And a canvas that has come to rest draws once more. A part may read what another works out later in the same frame,
 * and is then a frame behind; the frame it needs used to come by itself, when every canvas woke every other.
 */

/** How far outside the screen still counts as on it, so a canvas is up to date before it shows. */
const NEAR = "35% 0px";
/** How long after the last frame it skipped an unseen canvas draws one anyway (ms), and the least time between two canvases doing so. */
const REST = 700;
const APART = 150;
/** How long after a canvas's last frame its one more comes (ms). */
const ECHO = 120;

type View = {
  out: boolean;
  /** It skipped a frame since it last drew. */
  owes: boolean;
  /** Draw the next frame wherever the canvas is. */
  pass: boolean;
  /** The next frame is the one more. */
  echo: boolean;
  timer: ReturnType<typeof setTimeout> | undefined;
  wake: () => void;
};

const views = new WeakMap<THREE.WebGLRenderer, View>();
let nextTurn = 0;

/** Follows a canvas in and out of view; `wake` asks it for a frame. Returns the cleanup. */
export function watchView(gl: THREE.WebGLRenderer, wake: () => void) {
  const view: View = { out: false, owes: false, pass: false, echo: false, timer: undefined, wake };
  views.set(gl, view);
  const io = new IntersectionObserver(
    (entries) => {
      view.out = !entries[entries.length - 1].isIntersecting;
      if (!view.out && view.owes) wake();
    },
    { rootMargin: NEAR },
  );
  io.observe(gl.domElement);
  return () => {
    io.disconnect();
    clearTimeout(view.timer);
    views.delete(gl);
  };
}

/** Lets the canvas's next frame draw even if nobody sees it: something new is in the scene, and its geometry and prints go to the GPU with it. */
export function letDraw(gl: THREE.WebGLRenderer) {
  const view = views.get(gl);
  if (!view) return;
  view.pass = true;
  view.echo = false;
}

/** Whether this frame should not be drawn: the canvas is off screen. */
export function outOfSight(gl: THREE.WebGLRenderer) {
  const view = views.get(gl);
  if (!view) return false;
  clearTimeout(view.timer);
  if (!view.out || view.pass) {
    view.owes = view.pass = false;
    return false;
  }
  view.owes = true;
  view.timer = setTimeout(payUp, REST, view);
  return true;
}

/** Tells that the canvas has drawn a frame: if no other follows, one more does. */
export function drew(gl: THREE.WebGLRenderer) {
  const view = views.get(gl);
  if (!view) return;
  if (!view.echo) view.timer = setTimeout(echo, ECHO, view);
  view.echo = false;
}

function echo(view: View) {
  view.echo = view.pass = true;
  view.wake();
}

/** Draws the frame an unseen canvas owes, one canvas at a time. */
function payUp(view: View) {
  const now = performance.now();
  if (now < nextTurn) {
    view.timer = setTimeout(payUp, nextTurn - now, view);
    return;
  }
  nextTurn = now + APART;
  view.pass = true;
  view.wake();
}
