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

/** The glide that is on its way, if any: calling it ends it, with everything in its place. */
let onItsWay: (() => void) | null = null;

/** Whether rows are gliding to new places. What is drawn after them (the cards on the home page's desk) goes along. */
export const gliding = () => onItsWay !== null;

/**
 * Everything beside `el` on the page, at every level: what could move when it grows or shrinks. Layers laid over or
 * behind the page stay as they are (a scene's canvas holds on to the screen), unless they say that they glide.
 */
function around(el: Element) {
  const out: HTMLElement[] = [];
  for (let n: Element | null = el; n?.parentElement && n !== document.body; n = n.parentElement) {
    for (const s of n.parentElement.children) {
      if (s === n || !(s instanceof HTMLElement) || !s.getClientRects().length) continue;
      if (s.hasAttribute("data-glides") || /static|relative|sticky/.test(getComputedStyle(s).position)) out.push(s);
    }
  }
  return out;
}

/**
 * `changeInPlace` for a list whose rows open under their names (`fold` is the part that opens). The page is laid out
 * once, with the kept row where it was. From there everything the change moved glides to its new place, the part that
 * opens comes out from under its name and the one that closes goes back under its own. All of it is set in one place,
 * frame by frame: the browser would run some of it ahead of the rest, and of the scenes that are drawn to match. A
 * frame that comes late holds it up and skips nothing. `then` runs before anything moves.
 */
export function glideInPlace(change: () => void, { list, fold, keep, most, then }: { list: Element; fold: string; keep?: Element; most?: number; then?: () => void }) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    changeInPlace(change, keep, most);
    then?.();
    return;
  }
  const rows = [...list.children] as HTMLElement[];
  const shows = (el: Element | null) => Boolean(el?.getClientRects().length);
  const parts = rows.map((row) => {
    const el = row.querySelector<HTMLElement>(fold);
    const open = shows(el) && !el?.hasAttribute("data-leaving");
    const at = open && el ? el.getBoundingClientRect() : null;
    const home = row.getBoundingClientRect();
    return { el, open, display: at && el ? getComputedStyle(el).display : "", box: at && { x: at.left - home.left, y: at.top - home.top, w: at.width, h: at.height } };
  });
  const all = [...rows, ...around(list)];
  const was = all.map((e) => e.getBoundingClientRect());
  changeInPlace(change, keep, most);
  const turned = parts.filter((p) => p.el && p.open !== (shows(p.el) && !p.el.hasAttribute("data-leaving")));
  if (!turned.length) {
    then?.();
    return;
  }
  // Pressed while another glide is on its way: this one takes over from where things are on the screen.
  onItsWay?.();
  then?.();
  const seen = (r: DOMRect) => r.bottom > 0 && r.top < innerHeight;
  const moves = all.flatMap((el, i) => {
    const now = el.getBoundingClientRect();
    const d = was[i].top - now.top;
    return Math.abs(d) >= 0.5 && (seen(was[i]) || seen(now)) ? [{ el, d }] : [];
  });
  const opens: HTMLElement[] = [];
  const closes: { el: HTMLElement; style: string }[] = [];
  let tallest = 0;
  for (const { el, open, display, box } of turned) {
    if (!el) continue;
    tallest = Math.max(tallest, box?.h ?? el.offsetHeight);
    if (!open) opens.push(el);
    else if (box) {
      // It has no place in the row any more: until it is gone it lies over it, where it was.
      const style = el.style.cssText;
      closes.push({ el, style });
      el.style.cssText = `${style};display:${display};position:absolute;inset:${box.y}px auto auto ${box.x}px;width:${box.w}px;height:${box.h}px;margin:0;pointer-events:none`;
      el.toggleAttribute("data-leaving", true);
    }
  }
  // The further it goes the longer it takes, within reason.
  const ms = Math.min(400, 240 + tallest * 0.3);
  const root = document.documentElement;
  let raf = 0;
  let last = 0;
  let gone = 0;
  const end = () => {
    cancelAnimationFrame(raf);
    onItsWay = null;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!onItsWay) root.style.overflowAnchor = "";
      }),
    );
    for (const m of moves) m.el.style.translate = "";
    for (const el of opens) el.style.clipPath = "";
    for (const c of closes) {
      c.el.style.cssText = c.style;
      c.el.toggleAttribute("data-leaving", false);
    }
  };
  const step = (at: number) => {
    // Safari's scroll anchoring goes along with a row that glides, and takes the kept one from under the finger.
    root.style.overflowAnchor = "none";
    gone += last ? Math.min(34, at - last) : 0;
    last = at;
    if (gone >= ms) return end();
    const left = (1 - gone / ms) ** 3;
    for (const m of moves) m.el.style.translate = `0 ${m.d * left}px`;
    // Room at the sides and the foot for what stands out of the part: a print's shadow, a focus ring.
    for (const el of opens) el.style.clipPath = `inset(0 -40px calc(${left * 100}% - ${24 * (1 - left)}px) -40px)`;
    for (const { el } of closes) {
      el.style.clipPath = `inset(0 -40px ${(1 - left) * 100}% -40px)`;
      el.style.opacity = `${left}`;
    }
    raf = requestAnimationFrame(step);
  };
  onItsWay = end;
  step(0);
}
