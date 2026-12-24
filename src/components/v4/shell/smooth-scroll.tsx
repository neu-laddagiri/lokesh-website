"use client";

import "lenis/dist/lenis.css";
import { useEffect } from "react";
import { setSmoother } from "./scroll-place";

/**
 * Momentum scrolling for the v4 pages. It drives the real window scroll, so
 * sticky sections, anchors, and scroll-linked scenes keep working, and it
 * steps aside for people who prefer reduced motion.
 *
 * Only mouse wheels are smoothed: touch screens scroll natively (Lenis leaves
 * touch alone anyway), so phones skip it entirely and never fetch it. autoRaf
 * runs its loop only while a scroll is animating; a page at rest draws no
 * frames for it.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let lenis: { destroy(): void } | null = null;
    let live = true;
    void import("lenis").then(({ default: Lenis }) => {
      if (!live) return;
      const l = new Lenis({ lerp: 0.11, smoothWheel: true, wheelMultiplier: 1, autoRaf: true });
      lenis = l;
      setSmoother(l);
    });
    return () => {
      live = false;
      setSmoother(null);
      lenis?.destroy();
    };
  }, []);
  return null;
}
