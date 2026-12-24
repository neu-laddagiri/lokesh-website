/*
 * Moving the page without anyone seeing it move: a section above the reader got shorter, and the scroll is set to match
 * in the same frame. The wheel's smoothing (smooth-scroll.tsx) keeps a scroll position of its own, so it is told too.
 */

type Smoother = { scrollTo(y: number, o: { immediate: boolean; force: boolean }): void };

let smoother: Smoother | null = null;

export function setSmoother(s: Smoother | null) {
  smoother = s;
}

export function scrollWas(y: number) {
  window.scrollTo({ top: y, behavior: "instant" });
  smoother?.scrollTo(scrollY, { immediate: true, force: true });
}
