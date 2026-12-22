"use client";

import "lenis/dist/lenis.css";
import { useEffect } from "react";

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
      if (live) lenis = new Lenis({ lerp: 0.11, smoothWheel: true, wheelMultiplier: 1, autoRaf: true });
    });
    return () => {
      live = false;
      lenis?.destroy();
    };
  }, []);
  return null;
}
