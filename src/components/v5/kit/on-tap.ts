/**
 * Runs `act` for a tap or a click on `el`, where it landed. It waits for the browser's click rather than acting on the
 * press: a touch that scrolls the page, or that only stops a fling, gets no click, so a swipe that begins on a scene
 * opens nothing. (The laptops acted on pointer down, and on a phone a scroll that began on one opened a project.) A
 * mouse or pen press that drags more than a few pixels is no click either, and the links and buttons over a scene keep
 * their own clicks. With `capture`, a layer takes the click before the one under it (it calls stopPropagation in act).
 * Returns the cleanup.
 */
export function onTap(el: HTMLElement, act: (e: MouseEvent) => void, capture = false) {
  let from: { x: number; y: number; touch: boolean } | null = null;
  const down = (e: PointerEvent) => {
    if (e.isPrimary) from = { x: e.clientX, y: e.clientY, touch: e.pointerType === "touch" };
  };
  const click = (e: MouseEvent) => {
    const f = from;
    from = null;
    if (!f || e.button !== 0 || (e.target as Element | null)?.closest("a, button, input, label")) return;
    // A touch the browser calls a tap is one; a mouse has no such judge, so a press that travelled is a drag.
    if (!f.touch && Math.hypot(e.clientX - f.x, e.clientY - f.y) > 6) return;
    act(e);
  };
  el.addEventListener("pointerdown", down, { capture, passive: true });
  el.addEventListener("click", click, { capture });
  return () => {
    el.removeEventListener("pointerdown", down, { capture });
    el.removeEventListener("click", click, { capture });
  };
}
