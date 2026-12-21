"use client";

import { useEffect, useState, useSyncExternalStore, type RefObject } from "react";

/*
 * Plain React hooks for desk pages. No three.js here, so the eager page
 * bundle can use them without pulling in the 3D code.
 */

const REDUCED = "(prefers-reduced-motion: reduce)";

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

/** WebGL2 available? null during server render. */
export function useWebGL(): boolean | null {
  return useSyncExternalStore(
    (onChange) => {
      webglListeners.add(onChange);
      return () => {
        webglListeners.delete(onChange);
      };
    },
    hasWebGL,
    () => null,
  );
}

/** The faces printed on objects, read from the v4 wrapper's CSS variables once loaded. */
export function useDeskFonts(probe: RefObject<HTMLElement | null>) {
  const [fonts, setFonts] = useState<{ display: string; mono: string } | null>(null);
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
