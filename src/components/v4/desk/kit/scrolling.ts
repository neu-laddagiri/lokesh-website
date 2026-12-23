/*
 * When the page was last scrolled, for work that should stay out of a scroll's way.
 */

let last = -1e9;
let listening = false;

function listen() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  const mark = () => {
    last = performance.now();
  };
  addEventListener("scroll", mark, { passive: true });
  addEventListener("wheel", mark, { passive: true });
  addEventListener("touchmove", mark, { passive: true });
}

/** Milliseconds since the page was last scrolled. It listens from the first time it is asked. */
export function sinceScroll() {
  listen();
  return performance.now() - last;
}
