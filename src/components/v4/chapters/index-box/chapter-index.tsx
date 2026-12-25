"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { preload } from "react-dom";
import { CanvasStill, PHONE, usePhoneWake, type StillSources } from "../../desk/kit/canvas-still";
import { useDarkTheme, useDeskFonts, useReducedMotion, useWebGL } from "../../desk/kit/hooks";
import { guarded } from "../../desk/kit/scene-guard";
import { useTip } from "../../desk/kit/use-tip";
import { useMountAhead } from "@/components/v5/kit/mount-ahead";
import { usePlayOnce } from "@/components/v5/kit/play-once";
import {
  ALL_STATE,
  HEADLINE,
  IX_COURSES,
  IX_GROUPS,
  IX_TERMS,
  SCROLL_UNITS,
  TOTALS,
  progressToState,
  readoutFor,
  stateToProgress,
  termState,
  type GroupId,
  type IndexView,
} from "./index-data";
import type { HoverTarget } from "./index-scene";
import "./index-box.css";
import { fig, sectionLabel } from "../order";
import { Arrow } from "@/components/v4/shell/arrow";

/**
 * The box at its opening state, box and shadow only (the mat is the page's), captured on a 390 px
 * phone where the camera fits 17 x 25 cm into the slot: 22.7 x 25 cm of view. Phones show it until
 * the live box has drawn; CSS scales it by the same fit (index-box.css, .ix-still).
 */
const IX_STILL: StillSources = {
  light: "/v4/index-still-light.webp",
  dark: "/v4/index-still-dark.webp",
  lightSmall: "/v4/index-still-phone-light.webp",
  darkSmall: "/v4/index-still-phone-dark.webp",
  smallUpTo: 720,
};

const IndexScene = guarded(dynamic(() => import("./index-scene"), { ssr: false }));

const MOBILE = "(max-width: 760px)";
const COARSE = "(hover: none)";
/** How long the live box takes to take the still's place on a phone, in ms (index-box.css, .ix-still). */
const SWAP = 420;

function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const q = matchMedia(query);
      q.addEventListener("change", cb);
      return () => q.removeEventListener("change", cb);
    },
    () => matchMedia(query).matches,
    () => false,
  );
}

/** Counts that tick one step at a time toward a new value. */
function useTicker(value: number, instant: boolean) {
  const [shown, setShown] = useState(value);
  const current = useRef(value);
  useEffect(() => {
    const from = current.current;
    if (from === value) return;
    const dur = instant ? 0 : Math.min(900, 240 + 40 * Math.abs(value - from));
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = dur ? Math.min(1, (now - start) / dur) : 1;
      const n = Math.round(from + (value - from) * (1 - (1 - k) ** 3));
      current.current = n;
      setShown(n);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, instant]);
  return shown;
}

/** The headline as letters that rise and settle in width; numbers get a marker. */
const TITLE_WORDS = (() => {
  let i = 0;
  return HEADLINE.split(" ").map((word) => ({
    word,
    num: /^\d+$/.test(word),
    letters: Array.from(word).map((ch) => ({ ch, i: i++ })),
  }));
})();

type Tip = { target: HoverTarget; x: number; y: number; touch: boolean };
// The box says where the pointer is only when that changes, so every tip it asks for is a new one.
const sameTip = (a: Tip, b: Tip) => a === b;

/** `heading="h1"` when the box opens /coursework, whose title it already says. */
export function ChapterIndex({ heading = "h2" }: { heading?: "h1" | "h2" } = {}) {
  const Heading = heading;
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const view = useRef<IndexView>({ t: ALL_STATE, filter: null, focus: null, frame: null });
  const wake = useRef<(() => void) | null>(null);
  const reduced = useReducedMotion();
  const dark = useDarkTheme();
  const webgl = useWebGL(IndexScene);
  const mobile = useMedia(MOBILE);
  const coarse = useMedia(COARSE);
  const fonts = useDeskFonts(stage);
  // Scroll drives the scene when there is a scene and motion is welcome.
  const scroll = webgl !== false && !reduced;
  const [state, setState] = useState(ALL_STATE);
  const [filter, setFilter] = useState<GroupId | null>(null);
  const [focus, setFocus] = useState<number | null>(null);
  const [tip, showTip] = useTip(sameTip);
  // The 3D sets up in a pause before the box is reached (half a screen away at the latest) and lets go when far away;
  // browsers cap live WebGL contexts.
  const near = useMountAhead(section, { near: 0.5 });
  const [armed, setArmed] = useState(false);
  const [entered, setEntered] = useState(false);
  const [ready, setReady] = useState(false);
  const [lastNear, setLastNear] = useState(near);
  if (lastNear !== near) {
    setLastNear(near);
    if (!near) setReady(false);
  }
  // On a phone the box is a still until the first scroll or touch (see usePhoneWake).
  const [awake] = usePhoneWake();
  const [stillGone, setStillGone] = useState(false);
  // Only where the box opens the page (/coursework): further down the home page it is built long
  // before anyone scrolls to it.
  const opener = heading === "h1";
  if (opener) {
    for (const theme of ["light", "dark"] as const) {
      preload(IX_STILL[theme], { as: "image", media: `${PHONE} and (prefers-color-scheme: ${theme})` });
    }
  }
  const [stageW, setStageW] = useState(0);

  // A box the scroll will flip stands closed until then, as in its still. (Before usePlayOnce: a box someone comes back
  // to is put where they left it.)
  useEffect(() => {
    if (scroll) view.current.t = 0;
  }, [scroll]);

  // Scroll position to a continuous state; the page shows the nearest whole one. The box flips through its terms once:
  // on the way back up it stays as it stands, and the buttons reach any term.
  const play = usePlayOnce(
    "index",
    section,
    stage,
    (p) => {
      const t = progressToState(p);
      view.current.t = t;
      wake.current?.();
      setState(Math.round(t));
    },
    // Until the box is there, nothing flips by unseen. On a phone it first takes the still's place, as closed as that.
    { on: scroll, wait: webgl !== false && !(ready && (stillGone || !opener || !mobile)) },
  );

  // Without scroll, the buttons set the state directly.
  useEffect(() => {
    if (scroll) return;
    view.current.t = state;
    wake.current?.();
  }, [scroll, state]);

  useEffect(() => {
    view.current.filter = filter;
    view.current.focus = focus;
    wake.current?.();
  }, [filter, focus]);

  // The free area the box is framed into, read from the layout. Only the 3D scene and the tips
  // use it, so it waits until the box is near the screen (see the observer below).
  useEffect(() => {
    const st = stage.current;
    const sl = slot.current;
    if (!st || !sl || !near) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const a = st.getBoundingClientRect();
      const b = sl.getBoundingClientRect();
      view.current.frame = { width: a.width, height: a.height, x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height };
      // Phones fade the scene out at the free band's edges (see the CSS mask).
      st.style.setProperty("--ix-band-top", `${b.top - a.top}px`);
      st.style.setProperty("--ix-band-bottom", `${b.bottom - a.top}px`);
      setStageW(a.width);
      wake.current?.();
    };
    const ro = new ResizeObserver(() => {
      if (!raf) raf = requestAnimationFrame(measure);
    });
    ro.observe(st);
    ro.observe(sl);
    raf = requestAnimationFrame(measure);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [near]);

  // The headline sets itself when the stage first comes into view.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const raf = requestAnimationFrame(() => setArmed(true));
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setEntered(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  const goTo = useCallback(
    (k: number) => {
      if (scroll) play.show(stateToProgress(k));
      else setState(k);
    },
    [scroll, play],
  );

  const onHover = useCallback((target: HoverTarget | null, x: number, y: number, touch: boolean) => {
    showTip(target && { target, x, y, touch });
  }, [showTip]);
  const onOpen = useCallback((course: number) => {
    window.location.assign(IX_COURSES[course].href);
  }, []);
  const onPickTerm = useCallback((term: number) => goTo(termState(term)), [goTo]);
  const onReady = useCallback(() => {
    setReady(true);
    window.setTimeout(() => setStillGone(true), SWAP);
  }, []);

  const read = readoutFor(state);
  const courses = useTicker(read.courses, reduced);
  const docs = useTicker(read.docs, reduced);
  const term = state >= 1 && state < ALL_STATE ? IX_TERMS[state - 1] : null;
  const howTo = webgl === false
    ? "Every code below opens its course page."
    : coarse
      ? "Tap a card to lift it out, then tap Open."
      : "Hover a card to lift it out of the box, and click to open its course page.";
  const caption =
    state <= 0
      ? "Scroll to flip through the box one term at a time, or pick a term below."
      : state >= ALL_STATE
        ? `${howTo} Several documents are team projects; the course pages name the teams.`
        : read.caption;
  const raised = filter ? IX_COURSES.filter((c) => c.group === filter).length : 0;
  const has3d = webgl === true && fonts !== null && near && awake;

  let tipBody: ReactNode = null;
  if (tip) {
    const x = stageW ? Math.min(stageW - 150, Math.max(150, tip.x)) : tip.x;
    if ("course" in tip.target) {
      const c = IX_COURSES[tip.target.course];
      const t = IX_TERMS[c.term];
      tipBody = (
        <div
          className="ix-tip"
          style={{ translate: `${x}px ${tip.y}px` }}
          data-leaving={tip.leaving || undefined}
          data-touch={tip.touch || undefined}
          aria-hidden={tip.touch ? undefined : true}
        >
          <span className="ix-tip__kicker">
            {c.code} / {t.label}
          </span>
          <span className="ix-tip__title">{c.title}</span>
          <span className="ix-tip__meta">
            {c.groupLabel}
            {c.docs > 0 ? `, ${c.docs} ${c.docs === 1 ? "document" : "documents"}` : ""}
          </span>
          {tip.touch ? (
            <a className="ix-tip__open" href={c.href}>
              Open {c.code} <Arrow to="out" />
            </a>
          ) : (
            <span className="ix-tip__hint">Click to open the course page</span>
          )}
        </div>
      );
    } else {
      const t = IX_TERMS[tip.target.term];
      tipBody = (
        <div
          className="ix-tip"
          style={{ translate: `${x}px ${tip.y}px` }}
          data-leaving={tip.leaving || undefined}
          aria-hidden="true"
        >
          <span className="ix-tip__kicker">{t.label}</span>
          <span className="ix-tip__title">
            {t.courses.length} {t.courses.length === 1 ? "course" : "courses"}, {t.docs}{" "}
            {t.docs === 1 ? "document" : "documents"}
          </span>
          <span className="ix-tip__hint">Click to flip to this term</span>
        </div>
      );
    }
  }

  return (
    <section
      ref={section}
      className="ix"
      // The v3 home page had a #courses section; old links land here.
      id="courses"
      data-section={sectionLabel("index")}
      data-scroll={scroll ? "true" : "false"}
      data-webgl={webgl === false ? "false" : undefined}
      aria-labelledby="ix-title"
      style={{ "--ix-units": SCROLL_UNITS, "--told": play.told } as CSSProperties}
    >
      <div
        ref={stage}
        className="ix-stage"
        data-armed={(armed && !reduced) || undefined}
        data-in={entered || undefined}
        data-live={ready || undefined}
      >
        <div className="ix-mat" data-grid={!(has3d && ready) || undefined} aria-hidden="true" />

        <div className="ix-head">
          <p className="dk-kicker">
            <span className="dk-dot" /> Coursework / The index box
          </p>
          <Heading id="ix-title" className="ix-title">
            <span className="sr-only">{HEADLINE}</span>
            <span aria-hidden="true">
              {TITLE_WORDS.map((w, wi) => (
                <span key={wi}>
                  <span className={w.num ? "ix-word ix-word--num" : "ix-word"}>
                    {w.letters.map((l) => (
                      <span key={l.i} className="ix-letter" style={{ "--i": l.i } as CSSProperties}>
                        {l.ch}
                      </span>
                    ))}
                  </span>{" "}
                </span>
              ))}
            </span>
          </Heading>
        </div>

        <div className="ix-readout">
          <p className="ix-through">
            <span className="ix-through__dot" style={{ "--c": term?.color ?? "var(--ink)" } as CSSProperties} />
            {read.label}
          </p>
          <dl className="ix-counts">
            <div className="ix-count">
              <dt>Courses</dt>
              <dd>
                <span className="ix-count__n">{courses}</span>
                <span className="ix-count__of">/{TOTALS.courses}</span>
              </dd>
            </div>
            <div className="ix-count">
              <dt>Documents</dt>
              <dd>
                <span className="ix-count__n">{docs}</span>
                <span className="ix-count__of">/{TOTALS.docs}</span>
              </dd>
            </div>
          </dl>
          <p className="ix-caption" aria-live="polite">
            {caption}
          </p>
        </div>

        <div ref={slot} className="ix-slot" aria-hidden="true">
          {opener && webgl !== false && !stillGone && (
            <CanvasStill sources={IX_STILL} width={1170} height={1287} className="ix-still" />
          )}
        </div>

        <div className="ix-controls">
          <nav className="ix-index" aria-label="Courses by term">
            <ol className="ix-terms" data-open={term ? "true" : undefined}>
              {IX_TERMS.map((t) => {
                const current = term?.index === t.index;
                return (
                  <li key={t.id} className="ix-row" data-current={current || undefined}>
                    <button
                      type="button"
                      className="ix-term"
                      aria-pressed={current}
                      onClick={() => goTo(termState(t.index))}
                      style={{ "--c": t.color } as CSSProperties}
                    >
                      <span className="ix-swatch" aria-hidden="true" />
                      <span aria-hidden="true">{t.short}</span>
                      <span className="sr-only">{t.label}</span>
                    </button>
                    <ul className="ix-codes">
                      {t.courses.map((c) => (
                        <li key={c.code}>
                          <a
                            href={c.href}
                            className="ix-code"
                            data-match={filter && c.group === filter ? "true" : undefined}
                            onFocus={() => setFocus(c.index)}
                            onBlur={() => setFocus(null)}
                            onPointerEnter={(e) => e.pointerType === "mouse" && setFocus(c.index)}
                            onPointerLeave={() => setFocus(null)}
                          >
                            {c.code}
                            <span className="sr-only">, {c.title}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ol>
            <p className="ix-hint" aria-hidden="true">
              {state >= ALL_STATE ? "Pick a term to see its codes" : "Scroll, or pick a term"}
            </p>
            <button type="button" className="ix-all" aria-pressed={state >= ALL_STATE} onClick={() => goTo(ALL_STATE)}>
              <span className="ix-all__long">{readoutFor(ALL_STATE).label}</span>
              <span className="ix-all__short" aria-hidden="true">
                All
              </span>
            </button>
          </nav>

          <div className="ix-filters" role="group" aria-label="Raise the courses in one subject">
            <button type="button" className="ix-chip" aria-pressed={filter === null} onClick={() => setFilter(null)}>
              All subjects
            </button>
            {IX_GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                className="ix-chip"
                aria-pressed={filter === g.id}
                onClick={() => setFilter(filter === g.id ? null : g.id)}
              >
                {g.label}
                <span className="ix-chip__n">{g.count}</span>
              </button>
            ))}
          </div>
          <p className="ix-status" aria-live="polite">
            {filter ? `${raised} of ${TOTALS.courses} courses raised` : ""}
          </p>
        </div>

        {has3d && (
          <div className="ix-canvas" data-ready={ready || undefined} aria-hidden="true">
            <IndexScene
              stageRef={stage}
              fonts={fonts}
              dark={dark}
              reduced={reduced}
              mobile={mobile}
              viewRef={view}
              wakeRef={wake}
              onHover={onHover}
              onOpen={onOpen}
              onPickTerm={onPickTerm}
              onReady={onReady}
            />
          </div>
        )}

        {tipBody}

        <p className="dk-fig ix-fig" aria-hidden="true">
          {fig("index")} / The index box, 5 x 3 in cards, to scale
        </p>
      </div>
    </section>
  );
}
