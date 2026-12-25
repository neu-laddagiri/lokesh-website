/*
 * Layers over the page: the co-op film and its card, search, the phone menu, a photo opened large. The page behind them
 * stays where it is, and the wheel or a finger moves only what can scroll inside the layer.
 */

let holders = 0;
let saved = { overflow: "", gutter: "" };

/**
 * One scroll lock for all of them. They overlap (the co-op card lands while the film is still fading out), so each
 * holds a lock and the page scrolls again only when the last one lets go. Where the scrollbar takes up room, that room
 * stays, or the page would jump sideways as the bar goes and comes back.
 */
export function lockScroll(): () => void {
  const root = document.documentElement;
  if (holders === 0) {
    saved = { overflow: root.style.overflow, gutter: root.style.scrollbarGutter };
    if (innerWidth > root.clientWidth) root.style.scrollbarGutter = "stable";
    root.style.overflow = "hidden";
  }
  holders += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders -= 1;
    if (holders > 0) return;
    root.style.overflow = saved.overflow;
    root.style.scrollbarGutter = saved.gutter;
  };
}

/**
 * Keeps the wheel and a finger inside a layer. The lock alone doesn't: the wheel's smoothing (smooth-scroll.tsx) moves
 * a locked page from script, and takes the wheel away from lists in the layer, unless the layer carries Lenis's mark.
 */
export function holdPage(layer: HTMLElement): () => void {
  const hold = (e: WheelEvent | TouchEvent) => {
    // Zooming is left alone: ctrl and the wheel, two fingers, or one finger on a page that is zoomed in.
    if (e.ctrlKey || ("touches" in e && e.touches.length > 1) || (visualViewport?.scale ?? 1) > 1.01) return;
    for (let n = e.target as Element | null; n && layer.contains(n); n = n.parentElement) {
      if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return;
    }
    if (e.cancelable) e.preventDefault();
  };
  layer.setAttribute("data-lenis-prevent", "");
  layer.addEventListener("wheel", hold, { passive: false });
  layer.addEventListener("touchmove", hold, { passive: false });
  return () => {
    layer.removeAttribute("data-lenis-prevent");
    layer.removeEventListener("wheel", hold);
    layer.removeEventListener("touchmove", hold);
  };
}

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Tab and Shift+Tab go round inside a layer that isn't a native dialog. */
export function keepTab(event: { key: string; shiftKey: boolean; preventDefault(): void }, layer: HTMLElement | null) {
  if (event.key !== "Tab" || !layer) return;
  // Visible ones only: getClientRects is empty under display: none, and unlike offsetParent it counts fixed elements.
  const items = [...layer.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
  if (items.length === 0) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (event.shiftKey && (active === first || active === layer)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}
