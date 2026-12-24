"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

/*
 * Plain React hooks for desk pages. No three.js here, so the eager page
 * bundle can use them without pulling in the 3D code.
 */

const REDUCED = "(prefers-reduced-motion: reduce)";

const noSubscribe = () => () => {};

/**
 * True when this render's HTML comes from the server (the server render, and the client render that hydrates it);
 * false in a render that starts on the client (after a client-side navigation). An inline <script> only runs in the
 * first case, so it is only rendered then (React warns about one rendered on the client, where it never runs).
 */
export function useServerRender() {
  return useSyncExternalStore(
    noSubscribe,
    () => false,
    () => true,
  );
}

/** Whether the page asks for reduced motion (live). */
export function useReducedMotion() {
  return useSyncExternalStore(
    (cb) => {
      const q = matchMedia(REDUCED);
      q.addEventListener("change", cb);
      return () => q.removeEventListener("change", cb);
    },
    () => matchMedia(REDUCED).matches,
    () => false,
  );
}

/**
 * Gives the browser a turn (input, paint) before the caller goes on: scheduler.yield where the
 * browser has it, so the work resumes ahead of other queued tasks, else a zero-delay timeout.
 */
export function yieldToMain(): Promise<void> {
  const s = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  return s?.yield ? s.yield() : new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Calls `fn` once, `ms` after it was last asked to. For lights that never rest (LEDs, a turning record): a scene where
 * nothing else moves asks for its next frame a moment from now instead of at once, so a screen that refreshes 120 times
 * a second does not have the whole of it drawn 120 times.
 */
export function useLater(fn: () => void) {
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return useCallback(
    (ms: number) => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(fn, ms);
    },
    [fn],
  );
}

const written = new WeakMap<HTMLElement, Map<string, string>>();

/**
 * Sets one style property, only when its value changes. Until the first write the element is taken
 * to show `initial` (the stylesheet's default), so a scroll handler for a section far down the
 * page writes nothing while it is out of reach. That matters on load: every chapter reads the
 * layout in the same frame, and a write between two reads makes the second one lay out the whole
 * page again.
 */
export function writeStyle(el: HTMLElement, prop: string, value: string, initial?: string) {
  let props = written.get(el);
  if (!props) written.set(el, (props = new Map()));
  if ((props.has(prop) ? props.get(prop) : initial) === value) return;
  props.set(prop, value);
  el.style.setProperty(prop, value);
}

const NARROW = "(max-width: 760px)";

/** Phone layout (the same 760 px break as the desk CSS), live. */
export function useNarrow() {
  return useSyncExternalStore(
    (cb) => {
      const q = matchMedia(NARROW);
      q.addEventListener("change", cb);
      return () => q.removeEventListener("change", cb);
    },
    () => matchMedia(NARROW).matches,
    () => false,
  );
}

/**
 * True once the browser first goes idle after mount (or after `timeout` ms). A scene that opens a
 * page mounts behind this, so its 3D code is fetched, evaluated and built after the page has
 * painted and hydrated, not in competition with them.
 */
export function useAfterIdle(timeout = 900) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => setIdle(true), { timeout });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(() => setIdle(true), 250);
    return () => window.clearTimeout(t);
  }, [timeout]);
  return idle;
}

/** Tracks the site theme (next-themes puts "dark" on <html>). */
export function useDarkTheme() {
  return useSyncExternalStore(
    (cb) => {
      const mo = new MutationObserver(cb);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      return () => mo.disconnect();
    },
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
}

/*
 * WebGL2 is assumed to work wherever the browser has the API. Probing with a
 * throwaway context was the page's first, and by far most expensive, context
 * (about 300 ms of main thread during hydration), and it was thrown away. The
 * real canvas finds out instead: if it can't get a context it calls
 * markWebGLFailed(), and every chapter switches to its fallback.
 */
let webglCache: boolean | null = null;
const webglListeners = new Set<() => void>();

/** The browser's data saver is on: the visitor asked for less data. */
function savesData() {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  return nav.connection?.saveData === true;
}

function hasWebGL() {
  // With data saver on, the desk is drawn from its stills and flat figures: the 3D code, models
  // and textures (several hundred kilobytes) never load.
  if (webglCache === null) webglCache = typeof WebGL2RenderingContext !== "undefined" && !savesData();
  return webglCache;
}

/** A canvas could not get a WebGL context after all: every chapter falls back. */
export function markWebGLFailed() {
  if (webglCache === false) return;
  webglCache = false;
  for (const listener of webglListeners) listener();
}

const failedScenes = new Set<object>();

/** One scene could not be drawn (scene-guard.tsx): its own chapter falls back, the others keep theirs. */
export function sceneFailed(scene: object) {
  failedScenes.add(scene);
  for (const listener of webglListeners) listener();
}

const onSceneChange = (onChange: () => void) => {
  webglListeners.add(onChange);
  return () => {
    webglListeners.delete(onChange);
  };
};

/** WebGL2 available, and `scene` (a guarded component) has not failed? null during server render. */
export function useWebGL(scene?: object): boolean | null {
  return useSyncExternalStore(
    onSceneChange,
    () => hasWebGL() && !(scene && failedScenes.has(scene)),
    () => null,
  );
}

/** Has this guarded component failed, most often because its code never arrived? */
export function useFailed(part: object): boolean {
  return useSyncExternalStore(
    onSceneChange,
    () => failedScenes.has(part),
    () => false,
  );
}

/** The scenes and chapters on the page still waiting for their faces: what is printed with them is not there yet. */
let faceless = 0;
export const awaitingFonts = () => faceless > 0;

/** The faces printed on objects, read from the v4 wrapper's CSS variables once loaded. */
export function useDeskFonts(probe: RefObject<HTMLElement | null>) {
  const [fonts, setFonts] = useState<{ display: string; mono: string } | null>(null);
  const waiting = fonts === null;
  // Its cleanup runs in the commit that brings the printed parts.
  useLayoutEffect(() => {
    if (!waiting) return;
    faceless++;
    return () => {
      faceless--;
    };
  }, [waiting]);
  useEffect(() => {
    const root = (probe.current?.closest(".v4") as HTMLElement | null) ?? document.documentElement;
    const cs = getComputedStyle(root);
    const display = cs.getPropertyValue("--font-v4-display").trim() || "sans-serif";
    const mono = cs.getPropertyValue("--font-v4-mono").trim() || "monospace";
    let live = true;
    Promise.all([
      document.fonts.load(`900 40px ${display}`),
      document.fonts.load(`700 40px ${display}`),
      document.fonts.load(`500 20px ${mono}`),
    ])
      .catch(() => undefined)
      .then(() => {
        if (live) setFonts({ display, mono });
      });
    return () => {
      live = false;
    };
  }, [probe]);
  return fonts;
}
