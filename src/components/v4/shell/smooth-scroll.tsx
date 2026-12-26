"use client";

import "lenis/dist/lenis.css";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { setSmoother, stopGlide } from "./scroll-place";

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
  useGlideEnds();
  useStraightBack();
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

/** A press, a key, the Back button: from here on something else may move the page. */
const TAKEOVERS = ["pointerdown", "keydown", "popstate"] as const;

/**
 * A glide lasts about a second after the wheel, and people click before it is over. It ends there:
 * - with the page: it would go on across the change and pull the new page from its top to wherever the old one was headed;
 * - with a press: it would win over the scrolling a link or a button starts, and slide a link away from under the pointer.
 */
function useGlideEnds() {
  const path = usePathname();
  useLayoutEffect(() => {
    stopGlide();
    // The framework puts the page at its top in this same commit; from there the wheel goes on.
    queueMicrotask(stopGlide);
  }, [path]);
  useEffect(() => {
    const first = { capture: true, passive: true };
    for (const e of TAKEOVERS) addEventListener(e, stopGlide, first);
    return () => {
      for (const e of TAKEOVERS) removeEventListener(e, stopGlide, first);
    };
  }, []);
}

/** How long a page someone goes back to has to be put where it was, in ms. */
const BACK = 3000;

/**
 * Links within a page glide to their section (scroll-behavior in globals.css). The browser would glide the same way
 * when it puts a page someone goes back to where it was left: a ride from its top through every section, waking each
 * one's 3D. So for going back and forward between pages the page is simply there.
 */
function useStraightBack() {
  const path = usePathname();
  const at = useRef(path);
  useEffect(() => {
    at.current = path;
  }, [path]);
  useEffect(() => {
    const root = document.documentElement;
    let timer = 0;
    const onPop = () => {
      if (location.pathname === at.current) return;
      root.style.scrollBehavior = "auto";
      window.clearTimeout(timer);
      timer = window.setTimeout(() => (root.style.scrollBehavior = ""), BACK);
    };
    addEventListener("popstate", onPop);
    return () => {
      removeEventListener("popstate", onPop);
      window.clearTimeout(timer);
      root.style.scrollBehavior = "";
    };
  }, []);
}
