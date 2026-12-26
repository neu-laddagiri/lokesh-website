/*
 * Moving the page without anyone seeing it move: a section above the reader got shorter, and the scroll is set to match
 * in the same frame. The wheel's smoothing (smooth-scroll.tsx) keeps a scroll position of its own, so it is told too.
 */

import { flushSync } from "react-dom";

type Smoother = { scrollTo(y: number, o: { immediate: boolean; force: boolean }): void; reset(): void };

let smoother: Smoother | null = null;

export function setSmoother(s: Smoother | null) {
  smoother = s;
}

/** Ends the wheel's glide where the page is now. Left alone, it goes on to where it was headed, whatever else moves the page. */
export function stopGlide() {
  smoother?.reset();
}

export function scrollWas(y: number) {
  window.scrollTo({ top: y, behavior: "instant" });
  smoother?.scrollTo(scrollY, { immediate: true, force: true });
}

/**
 * Leaves things above the screen undrawn for the frame in which they change size or place. The browser's layout-shift
 * score looks up where they were with the scroll of afterwards, and would count them as content that jumped on screen.
 */
export function undrawn(els: HTMLElement[]) {
  const all = els.filter((e) => !e.contains(document.activeElement));
  const show = (v: string) => all.forEach((e) => (e.style.visibility = v));
  show("hidden");
  requestAnimationFrame(() => requestAnimationFrame(() => show("")));
}

/**
 * Makes a change (state updates) that lets things on the page grow or shrink. `keep`, if given, stays where it is on the
 * screen: a row someone taps in a list while another one closes above it. The page goes back by `most` at the most.
 */
export function changeInPlace(change: () => void, keep?: Element, most = Infinity) {
  const was = keep?.getBoundingClientRect().top ?? 0;
  // The browser's own scroll anchoring would make the correction a second time, or one nobody asked for.
  const root = document.documentElement;
  root.style.overflowAnchor = "none";
  flushSync(change);
  const moved = keep ? Math.max(-most, keep.getBoundingClientRect().top - was) : 0;
  if (Math.abs(moved) > 1) scrollWas(scrollY + moved);
  requestAnimationFrame(() => {
    root.style.overflowAnchor = "";
  });
}
