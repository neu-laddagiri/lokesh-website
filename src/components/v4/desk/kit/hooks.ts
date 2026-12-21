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

let webglCache: boolean | null = null;
function hasWebGL() {
  if (webglCache === null) {
    try {
      webglCache = Boolean(document.createElement("canvas").getContext("webgl2"));
    } catch {
      webglCache = false;
    }
  }
  return webglCache;
}

/** WebGL2 available? null during server render. */
export function useWebGL(): boolean | null {
  return useSyncExternalStore(
    () => () => {},
    () => hasWebGL(),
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
