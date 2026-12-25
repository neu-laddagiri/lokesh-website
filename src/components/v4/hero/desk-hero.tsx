"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { preload } from "react-dom";
import { DESK_BY_ID, DESK_OBJECTS, type DeskObjectId } from "../desk/objects-data";
import type { DeskApi, DeskLayout, Slot } from "../desk/desk-scene";
import { useDarkTheme, useDeskFonts, useNarrow, useReducedMotion, useWebGL } from "../desk/kit/hooks";
import { guarded } from "../desk/kit/scene-guard";
import { CanvasStill, type StillSources } from "../desk/kit/canvas-still";
import { canvasDue } from "../desk/kit/frame-hold";
import { sinceScroll } from "../desk/kit/scrolling";
import { useTip } from "../desk/kit/use-tip";
import { useFetchAhead } from "@/components/v5/kit/mount-ahead";
import { PROFILE_LINKS } from "@/lib/profile-links";
import { CoopPlayButton } from "@/components/coop/coop-play-button";
import { SOCIAL } from "@/components/shell/social-marks";
import { useWidthWave } from "../shell/width-wave";
import { fig, sectionLabel } from "../chapters/order";
import { Arrow } from "@/components/v4/shell/arrow";

const fetchDesk = () => import("../desk/desk-scene");
const DeskScene = guarded(dynamic(fetchDesk, { ssr: false }));

/** Resting places on the desk, in centimetres inside the desk region. */
const SLOTS: Record<DeskObjectId, { x: number; y: number; w: number; h: number }> = {
  pass: { x: 0, y: 0, w: 21, h: 8.2 },
  ball: { x: 22.7, y: 0.75, w: 6.7, h: 6.7 },
  phone: { x: 0, y: 9.9, w: 7.15, h: 14.7 },
  cards: { x: 8.85, y: 9.9, w: 9.4, h: 12.2 },
  badge: { x: 19.95, y: 10.35, w: 5.4, h: 8.6 },
  pencil: { x: 28.5, y: 9.9, w: 0.75, h: 17.6 },
  index: { x: 0, y: 26.3, w: 12.7, h: 8.4 },
  deck: { x: 14.4, y: 26.1, w: 8.9, h: 8.8 },
  ruler: { x: 0, y: 36.8, w: 30, h: 2.6 },
  whistle: { x: 19.7, y: 20.6, w: 8.1, h: 3.5 },
};
/** Width of the desk region in centimetres (the ruler sets it). */
const REGION_W = 30;

const NAME = ["Lokesh", "Addagiri"] as const;

/** How long a reader has been still with the phone's desk on screen before its 3D is set up, in ms. */
const STAY = 600;

/**
 * When the live desk mounts. Wide screens: once the browser is idle after load, so the 3D never
 * competes with first paint, and the objects drop in. Phones show the desk as a still from the
 * first paint (most of it starts below the fold), and nothing 3D before the first scroll, touch or
 * key: a phone's first seconds go to the page. That first touch is mostly the swipe that leaves the
 * desk, so its 3D is set up once someone stays with it; for a reader who goes on, the laptop under it
 * is next. `request` wakes it early (a tap on Make a mess, keyboard focus on the desk).
 */
function useDeskWake(desk: RefObject<HTMLElement | null>) {
  const [wake, setWake] = useState(false);
  const [touched, setTouched] = useState(false);
  const request = useCallback(() => setWake(true), []);
  useEffect(() => {
    if (wake) return;
    if (!matchMedia(PHONE).matches) {
      // Fetch the scene code right away; mount it a moment later.
      void import("../desk/desk-scene");
      const w = window as Window & {
        requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      if (w.requestIdleCallback) {
        const id = w.requestIdleCallback(() => setWake(true), { timeout: 900 });
        return () => w.cancelIdleCallback?.(id);
      }
      const t = window.setTimeout(() => setWake(true), 250);
      return () => window.clearTimeout(t);
    }
    const go = () => setTouched(true);
    const events = ["scroll", "touchstart", "pointerdown", "keydown", "wheel"] as const;
    for (const e of events) addEventListener(e, go, { passive: true, once: true });
    return () => {
      for (const e of events) removeEventListener(e, go);
    };
  }, [wake]);
  useEffect(() => {
    const el = desk.current;
    if (!touched || wake || !el) return;
    // The scenes under it wait a moment, in case the reader stays.
    let free: (() => void) | null = canvasDue();
    const letOthers = window.setTimeout(() => {
      free?.();
      free = null;
    }, 2 * STAY);
    let timer = 0;
    // Counted in looks, not on the clock: while the page is busy no scroll is heard, and that is not standing still.
    let still = 0;
    sinceScroll();
    const look = () => {
      still = sinceScroll() > 100 ? still + 100 : 0;
      if (still >= STAY) setWake(true);
      else timer = window.setTimeout(look, 100);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        window.clearTimeout(timer);
        still = 0;
        if (e.isIntersecting) timer = window.setTimeout(look, 100);
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
      window.clearTimeout(letOthers);
      free?.();
    };
  }, [touched, wake, desk]);
  return [wake, request] as const;
}

/** The phone layout's break (the desk CSS and useNarrow use the same one). */
const PHONE = "(max-width: 760px)";

/**
 * The phone still in each theme: an 800 px copy for ordinary screens, the full 1288 px one for
 * dense ones. It is displayed 34 cm wide where 33.5 cm fill the screen, so about 102vw.
 */
const STILL = (theme: "light" | "dark") => ({
  src: `/v4/desk-still-${theme}.webp`,
  srcSet: `/v4/desk-still-phone-${theme}.webp 800w, /v4/desk-still-${theme}.webp 1288w`,
  sizes: "102vw",
});
const DESK_STILL: StillSources = {
  light: STILL("light").src,
  dark: STILL("dark").src,
  lightSmall: "/v4/desk-still-phone-light.webp",
  darkSmall: "/v4/desk-still-phone-dark.webp",
  smallUpTo: 800,
};

type DeskTip = { id: DeskObjectId; x: number; y: number };
const sameTip = (a: DeskTip, b: DeskTip) => a.id === b.id && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5;

/** Writes each letter's own middle on it (--cx, --cy, from the stage's corner), without the wave that moves it. */
function placeLetters(name: HTMLElement, st: HTMLElement) {
  for (const letter of name.querySelectorAll<HTMLElement>(".wv-letter")) {
    let x = letter.offsetWidth / 2;
    let y = letter.offsetHeight / 2;
    for (let e: HTMLElement | null = letter; e && e !== st; e = e.offsetParent as HTMLElement | null) {
      x += e.offsetLeft;
      y += e.offsetTop;
    }
    letter.style.setProperty("--cx", `${x}px`);
    letter.style.setProperty("--cy", `${y}px`);
  }
}

export function DeskHero() {
  // The phone still is fetched from the top of the page, in the scheme the site will open in (it
  // follows the system until someone picks a theme), at normal priority: it is drawn into a canvas
  // and must not hold up the page's own text and styles.
  for (const theme of ["light", "dark"] as const) {
    const still = STILL(theme);
    preload(still.src, {
      as: "image",
      imageSrcSet: still.srcSet,
      imageSizes: still.sizes,
      media: `${PHONE} and (prefers-color-scheme: ${theme})`,
    });
  }
  const stage = useRef<HTMLElement>(null);
  const region = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLHeadingElement>(null);
  const api = useRef<DeskApi | null>(null);
  // True while a desk link has keyboard focus, so the tip says how to open it from the keyboard.
  const [keyed, setKeyed] = useState(false);
  const [tip, showTip] = useTip(sameTip);
  const [tidy, setTidy] = useState(true);
  const reduced = useReducedMotion();
  const dark = useDarkTheme();
  const webgl = useWebGL(DeskScene);
  // Printing on objects waits for the real fonts.
  const fonts = useDeskFonts(stage);
  const narrow = useNarrow();
  const [wake, requestWake] = useDeskWake(region);
  useFetchAhead(fetchDesk);
  // The live desk has drawn its first frame (the phone still fades out then, and goes).
  const [live, setLive] = useState(false);
  const [stillGone, setStillGone] = useState(false);
  // It sets itself up first: the scenes under it wait until it has drawn (whenPaused). On a phone, from its wake on.
  const due = webgl !== false && (wake || !narrow) && !live;
  useEffect(() => (due ? canvasDue() : undefined), [due]);
  // A tap on Make a mess before the phone's desk is live: done once it is.
  const pending = useRef<"mess" | "tidy" | null>(null);
  const onReady = useCallback(() => {
    setLive(true);
    window.setTimeout(() => setStillGone(true), 800);
    const act = pending.current;
    pending.current = null;
    if (act) api.current?.[act]();
  }, []);

  const readLayout = useCallback((): DeskLayout | null => {
    const st = stage.current;
    const rg = region.current;
    if (!st || !rg) return null;
    const sr = st.getBoundingClientRect();
    const rr = rg.getBoundingClientRect();
    const scale = rr.width / REGION_W;
    const slots: DeskLayout["slots"] = {};
    for (const [id, s] of Object.entries(SLOTS) as [DeskObjectId, (typeof SLOTS)[DeskObjectId]][]) {
      const slot: Slot = {
        cx: rr.left - sr.left + (s.x + s.w / 2) * scale,
        cy: rr.top - sr.top + (s.y + s.h / 2) * scale,
        w: s.w * scale,
        h: s.h * scale,
      };
      slots[id] = slot;
    }
    return { scale, width: sr.width, height: sr.height, slots };
  }, []);

  // The name opens up near the pointer, without moving layout, and stops short of the things on the desk.
  const wall = useCallback(() => (region.current?.getBoundingClientRect().left ?? Infinity) - 12, []);
  useWidthWave(nameRef, { enabled: !reduced, wall });

  // Where the night lamp hangs: its pool on the desk (--mx, --my) and on the name (--vx, --vy, which stay put when the
  // pointer leaves, so the name lights up again from where the lamp was). Every letter knows its own middle.
  useEffect(() => {
    const st = stage.current;
    const name = nameRef.current;
    if (!st || !name) return;
    let raf = 0;
    let mx = -9999;
    let my = -9999;
    const paint = () => {
      raf = 0;
      const sr = st.getBoundingClientRect();
      const x = `${mx - sr.left}px`;
      const y = `${my - sr.top}px`;
      st.style.setProperty("--mx", x);
      st.style.setProperty("--my", y);
      const lamp = mx > -9999;
      st.toggleAttribute("data-lamp", lamp);
      if (!lamp) return;
      st.style.setProperty("--vx", x);
      st.style.setProperty("--vy", y);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mx = e.clientX;
      my = e.clientY;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const leave = () => {
      mx = my = -9999;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const letters = new ResizeObserver(() => placeLetters(name, st));
    letters.observe(name);
    letters.observe(st);
    st.addEventListener("pointermove", move);
    st.addEventListener("pointerleave", leave);
    return () => {
      letters.disconnect();
      st.removeEventListener("pointermove", move);
      st.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(raf);
    };
  }, []);

  const onHover = useCallback((id: DeskObjectId | null, x: number, y: number) => {
    showTip(id && { id, x, y });
  }, [showTip]);

  const onOpen = useCallback((id: DeskObjectId) => {
    const href = DESK_BY_ID[id].href;
    if (href) window.location.assign(href);
  }, []);

  const tipObj = tip ? DESK_BY_ID[tip.id] : null;
  let letterIndex = 0;

  return (
    <section
      ref={stage}
      className="dk-stage"
      aria-labelledby="dk-name"
      data-section={sectionLabel("hero")}
      data-live={live || undefined}
    >
      <div className="dk-mat" aria-hidden="true" />
      <div className="dk-copy">
        {/* The Verisk intro, kept as a button to play (his call, 2026-12-20). */}
        <div className="dk-play">
          <CoopPlayButton />
        </div>
        <p className="dk-kicker">
          <span className="dk-dot" /> Northeastern University / Boston
        </p>
        <h1 id="dk-name" ref={nameRef} className="dk-name">
          {NAME.map((word) => (
            <span key={word} className="dk-line wv-line">
              <span className="dk-word">
                {Array.from(word).map((ch) => {
                  const i = letterIndex++;
                  return (
                    <span key={i} className="dk-letter wv-letter" style={{ "--i": i } as React.CSSProperties} aria-hidden="true">
                      <span className="wv-ghost">{ch}</span>
                      <span className="wv-glyph">{ch}</span>
                    </span>
                  );
                })}
              </span>
              <span className="sr-only">{word}</span>
            </span>
          ))}
        </h1>
        <p className="dk-lede">
          Data science and business at Northeastern. In January 2027 I start a Technology Services Group co-op at
          Verisk. After that, I’m looking for a summer 2027 internship in data, analytics, or
          operations.
        </p>
        <div className="dk-actions">
          <a className="dk-btn dk-btn--primary" href="mailto:addagiri.l@northeastern.edu">
            <span>Email me</span>
            <Arrow to="out" />
          </a>
          <a className="dk-btn" href={PROFILE_LINKS.resume}>
            Resume
          </a>
          {/* My profiles, as marks; one group, so they wrap to a new line together. */}
          <span className="dk-social">
            {SOCIAL.map(({ id, label, href, Mark }) => (
              <a key={id} className="dk-btn dk-btn--mark" href={href} target="_blank" rel="noopener noreferrer" title={label}>
                <Mark size={19} />
                <span className="sr-only">{label}</span>
              </a>
            ))}
          </span>
          {webgl && (
            <button
              type="button"
              className="dk-btn dk-btn--ghost dk-toggle"
              data-tidy={tidy}
              aria-label={tidy ? "Make a mess of the desk" : "Tidy the desk"}
              onClick={() => {
                const act = tidy ? "mess" : "tidy";
                if (api.current && live) api.current[act]();
                else {
                  pending.current = act;
                  requestWake();
                }
              }}
            >
              {/* Both labels share one grid cell, so the button never changes width. */}
              <span className="dk-toggle__label" aria-hidden="true">
                <span className="dk-btn__icon">✶</span> Make a mess
              </span>
              <span className="dk-toggle__label" aria-hidden="true">
                <span className="dk-btn__icon">▦</span> Tidy up
              </span>
            </button>
          )}
        </div>
      </div>

      <div ref={region} className="dk-region" aria-hidden="true">
        {(Object.keys(SLOTS) as DeskObjectId[]).map((id) => {
          const s = SLOTS[id];
          return (
            <span
              key={id}
              className="dk-slot"
              data-id={id}
              style={{
                left: `calc(${s.x} * var(--cm))`,
                top: `calc(${s.y} * var(--cm))`,
                width: `calc(${s.w} * var(--cm))`,
                height: `calc(${s.h} * var(--cm))`,
              }}
            />
          );
        })}
        {/* Phones: the tidy desk as a still from the first paint until the live desk has drawn (for
            good without WebGL). Drawn into a canvas, as a stand-in for the scene's canvas. */}
        {!stillGone && <CanvasStill sources={DESK_STILL} width={1288} height={1644} className="dk-still dk-still--phone" />}
        {webgl === false && !narrow && (
          // eslint-disable-next-line @next/next/no-img-element -- a fallback still, fetched only when WebGL is missing
          <img
            className="dk-still"
            src={dark ? "/v4/desk-still-dark.webp" : "/v4/desk-still-light.webp"}
            alt=""
            width={1288}
            height={1644}
            decoding="async"
          />
        )}
      </div>

      {/* The keyboard path to the desk: a link per object that opens something. Focus lifts the
          object and opens its tip, as a hover does; the link shows as a pill while focused. */}
      <ul className="dk-keys" aria-label="On the desk">
        {DESK_OBJECTS.filter((o) => o.href).map((o) => (
          <li key={o.id}>
            <a
              className="dk-key"
              href={o.href ?? undefined}
              onFocus={() => {
                setKeyed(true);
                if (api.current) api.current.focus(o.id);
                else requestWake();
              }}
              onBlur={() => {
                setKeyed(false);
                api.current?.focus(null);
              }}
            >
              {o.label}
              <span className="sr-only">: {o.note}</span>
            </a>
          </li>
        ))}
      </ul>

      <p className="dk-fig" aria-hidden="true">
        {fig("hero")} / The desk, to scale{webgl === false ? "" : " / Drag anything"}
      </p>

      {webgl && fonts && wake && (
        <div className="dk-canvas-wrap">
          <DeskScene
            stage={stage}
            readLayout={readLayout}
            fonts={fonts}
            dark={dark}
            // On a phone the still shows the tidy desk, so the live one starts tidy too.
            intro={!reduced && !narrow}
            onReady={onReady}
            apiRef={api}
            onHover={onHover}
            onOpen={onOpen}
            onTidyChange={setTidy}
          />
        </div>
      )}

      {tip && tipObj && (
        <div
          className="dk-tip"
          data-leaving={tip.leaving || undefined}
          style={{ translate: `${tip.x}px ${tip.y}px` }}
          role="status"
        >
          <span className="dk-tip__kicker">{tipObj.label}</span>
          <span className="dk-tip__note">{tipObj.note}</span>
          <span className="dk-tip__hint">
            {keyed ? "Press Enter to open" : tipObj.href ? "Click to open, or drag it" : "Just a prop. Drag it"}
          </span>
        </div>
      )}
    </section>
  );
}
