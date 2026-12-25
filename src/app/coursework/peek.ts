/**
 * The object a course is remembered by, carried beside the pointer while its title is pointed at. The pictures are the
 * stories' own stills (public/v5/stills), so the calculator beside FINA 2201 is the one on its page.
 */
const OBJECTS: Record<string, string> = {
  acct1201: "tesla-vs-ford",
  af3116: "af3116",
  cs1200: "cs1200",
  cs1210: "cs1210",
  cs1800: "cs1800",
  cs3200: "rate-shifts",
  ds2500: "banking-fraud",
  ds3000: "referee",
  ds3500: "vibe-check",
  econ1115: "malaysia-poster",
  engw1111: "more-than-a-game",
  fina2201: "fina2201",
  gbst1012: "seoul-nyc-tourism",
  honr1102: "honors-storymap",
  intb1203: "costco-chile",
  math1231: "tshirt-campaign",
  mg4057: "shms-rollout",
  mgsc2301: "sec-football",
  mktg2201: "spotify-match",
};

/** How far the picture's middle stays from the course's column, and how much of the pointer's way along the title it goes
    with. Where neither side has room it keeps to the pointer instead. */
const BESIDE = 160;
const DRIFT = 0.1;
const AWAY = 170;
/** How much of the way there it goes in a sixtieth of a second. */
const FOLLOW = 0.2;
const TILT = 7;
/** A pointer between two lines of a title is still on it. */
const GRACE = 90;

/** Follows titles marked `data-peek="<course slug>"` inside `box`, with a mouse only; returns what takes it away. */
export function mountPeek(box: HTMLElement, card: HTMLElement) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const pictures = new Map<string, HTMLImageElement>();
  let shown: HTMLImageElement | null = null;
  let frame = 0, last = 0, x = 0, y = 0, toX = 0, toY = 0, tilt = 0, leaving = 0;

  const picture = (slug: string) => {
    const src = `/v5/stills/${OBJECTS[slug]}-${document.documentElement.classList.contains("dark") ? "dark" : "light"}.webp`;
    let img = pictures.get(src);
    if (!img) {
      img = new Image(780, 912);
      img.alt = "";
      img.decoding = "async";
      img.src = src;
      pictures.set(src, img);
      card.append(img);
    }
    return img;
  };

  const step = (now: number) => {
    const frames = last ? Math.min(4, (now - last) / 16.7) : 1;
    last = now;
    const part = calm.matches ? 1 : 1 - (1 - FOLLOW) ** frames;
    const dx = (toX - x) * part;
    x += dx;
    y += (toY - y) * part;
    const lean = calm.matches ? 0 : Math.max(-TILT, Math.min(TILT, (dx / frames) * 0.9));
    tilt += (lean - tilt) * 0.18 * frames;
    card.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${tilt.toFixed(2)}deg)`;
    const still = Math.abs(toX - x) < 0.3 && Math.abs(toY - y) < 0.3 && Math.abs(tilt) < 0.05;
    frame = still ? 0 : requestAnimationFrame(step);
    if (still) last = 0;
  };

  const stay = () => {
    clearTimeout(leaving);
    leaving = 0;
  };
  // Beside the course's column, on a side with room for it, so that the course's own words stay readable.
  const beside = (title: HTMLElement, at: number) => {
    const { left, right } = title.closest("h4")!.getBoundingClientRect();
    const drift = (at - (left + right) / 2) * DRIFT;
    if (right + 2 * BESIDE <= innerWidth) return right + BESIDE + drift;
    if (left >= 2 * BESIDE) return left - BESIDE + drift;
    return at + (at > innerWidth * 0.6 ? -AWAY : AWAY);
  };
  const hide = () => {
    stay();
    shown?.classList.remove("is-on");
    shown = null;
  };

  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const title = (e.target as Element).closest<HTMLElement>("[data-peek]");
    const slug = title?.dataset.peek;
    if (!title || !slug || !(slug in OBJECTS)) {
      if (shown && !leaving) leaving = window.setTimeout(hide, GRACE);
      return;
    }
    stay();
    toX = beside(title, e.clientX);
    toY = Math.max(130, Math.min(innerHeight - 130, e.clientY));
    const next = picture(slug);
    if (next !== shown) {
      if (!shown) [x, y, tilt] = [toX, toY, 0];
      shown?.classList.remove("is-on");
      next.classList.add("is-on");
      shown = next;
    }
    if (!frame) frame = requestAnimationFrame(step);
  };

  box.addEventListener("pointermove", move);
  box.addEventListener("pointerleave", hide);
  window.addEventListener("scroll", hide, { passive: true });
  return () => {
    box.removeEventListener("pointermove", move);
    box.removeEventListener("pointerleave", hide);
    window.removeEventListener("scroll", hide);
    stay();
    cancelAnimationFrame(frame);
    card.replaceChildren();
  };
}
