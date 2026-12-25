/*
 * While a view transition runs (the lamp's light spreading, one page giving way to the next), its pictures cover the
 * page and a press lands on nothing. So the first press ends the transition and goes to what is under it.
 */

type WithTransition = Document & { activeViewTransition?: ViewTransition | null };

/** For browsers that don't say which transition is running: the ones the site started itself. */
let own: ViewTransition | null = null;

/** Notes a transition the site starts. Returns it. */
export function covers(t: ViewTransition) {
  own = t;
  t.finished.finally(() => {
    if (own === t) own = null;
  });
  return t;
}

/** Hands on every press a transition catches. Returns the cleanup. */
export function letClicksThrough() {
  const root = document.documentElement;
  let caught = false;
  // The pictures are gone before the finger lifts: a tap looks for its target only then.
  const onDown = (e: PointerEvent) => {
    const t = (document as WithTransition).activeViewTransition ?? own;
    caught = t !== null && e.target === root;
    if (caught) t?.skipTransition();
  };
  // A mouse went down on the pictures and up on the page, so the browser gives the click to what holds both: the root.
  const onClick = (e: MouseEvent) => {
    if (!caught) return;
    caught = false;
    if (e.target === root) document.elementFromPoint(e.clientX, e.clientY)?.dispatchEvent(new MouseEvent("click", e));
  };
  addEventListener("pointerdown", onDown, true);
  addEventListener("click", onClick, true);
  return () => {
    removeEventListener("pointerdown", onDown, true);
    removeEventListener("click", onClick, true);
  };
}
