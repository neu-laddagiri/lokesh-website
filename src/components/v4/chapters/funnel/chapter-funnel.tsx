"use client";

import "./funnel.css";
import dynamic from "next/dynamic";
import { Fragment, useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { useDarkTheme, useDeskFonts, useReducedMotion, useWebGL, writeStyle } from "../../desk/kit/hooks";
import { guarded } from "../../desk/kit/scene-guard";
import {
  CASE_STUDY,
  HEADLINE,
  HELD_ALL,
  LAUNCH,
  OTHERS,
  RANKED,
  ROLE,
  SAME_SIX_COLUMNS,
  SAME_SIX_TESTS,
  SCHOOLS,
  STEPS,
  SUMMARY,
  TESTS,
  seatHeld,
} from "./funnel-data";
import {
  BACK_Z,
  BOARD_CENTER,
  BOARD_D,
  BOARD_LEFT,
  BOARD_TOP,
  BOARD_W,
  DIMS,
  FIVE_Z,
  REGION_H,
  REGION_W,
  ROW_Z,
  RULE_HOME,
  RULE_REST,
  STRIP_CENTER,
  TRAY_CENTER,
  holeSlot,
  home,
  pile,
  pocketSlot,
  rowSlot,
} from "./funnel-layout";
import type { FunnelApi, FunnelLayout } from "./funnel-scene";
import { fig, sectionLabel } from "../order";

const FunnelScene = guarded(dynamic(() => import("./funnel-scene"), { ssr: false }));

/** Where each state starts along the pinned scroll (0 to 1). The sweep gets the longest stretch. */
const BANDS = [0, 0.15, 0.37, 0.57, 0.77];
/** Where a step button scrolls to, inside its band. */
const STOPS = [0.02, 0.24, 0.46, 0.66, 0.9];

function stateAt(p: number) {
  let k = 0;
  for (let i = 0; i < BANDS.length; i++) if (p >= BANDS[i]) k = i;
  return k;
}

/** A tiny store for the live count, so only the readout re-renders while counters cross the lip. */
function makeCount(start: number) {
  let value = start;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(n: number) {
      if (n === value) return;
      value = n;
      listeners.forEach((l) => l());
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}
type CountStore = ReturnType<typeof makeCount>;

const cm = (v: number) => `calc(${v.toFixed(3)} * var(--cm))`;

/** Kicker, headline (letters rise from a mask), role, and the case-study link. */
function Head({ variant }: { variant: "stage" | "flow" }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  let i = 0;
  return (
    <header className={`fn-head fn-head--${variant}`}>
      <p className="dk-kicker">
        <span className="dk-dot" /> Consulting / Rifflect / Fall 2026
      </p>
      <h2 ref={ref} id={variant === "stage" ? "fn-title" : undefined} className="fn-title" data-in={shown || undefined}>
        <span className="sr-only">{HEADLINE}</span>
        <span aria-hidden="true">
          {HEADLINE.split(" ").map((w, wi) => (
            <Fragment key={wi}>
              {wi > 0 && " "}
              <span className="fn-word">
                {Array.from(w).map((ch) => {
                  const k = i++;
                  return (
                    <span key={k} className="fn-letter" style={{ "--i": k } as CSSProperties}>
                      {ch}
                    </span>
                  );
                })}
              </span>
            </Fragment>
          ))}
        </span>
      </h2>
      <p className="fn-lede">
        {ROLE}{" "}
        <a className="fn-link" href={CASE_STUDY}>
          Read the case study<span aria-hidden="true"> ↗</span>
        </a>
      </p>
    </header>
  );
}

/** The big number for the state, or the live count while the rule sweeps. */
function Readout({ state, live, count }: { state: number; live: boolean; count: CountStore }) {
  const n = useSyncExternalStore(count.subscribe, count.get, count.get);
  const step = STEPS[state];
  // While the rule sweeps, the count is of counters still on the desk, not candidates.
  const value = live ? String(n) : step.value;
  const label = live ? "still on the desk" : step.label;
  const sub = live ? `${SCHOOLS - n} in the tray` : step.sub;
  return (
    <div className="fn-read" aria-hidden="true">
      <p className="fn-num" data-live={live || undefined}>
        <span key={live ? "live" : value} className="fn-num__v">
          {value}
        </span>
      </p>
      <p className="fn-num-label">
        <span>{label}</span>
        <span className="fn-num-sub">{sub}</span>
      </p>
    </div>
  );
}

/** Labels printed on the mat beside the objects (positions in region centimetres). */
function DeskLabels({ shown }: { shown: number }) {
  const six0 = rowSlot(0)[0] - DIMS.token.r;
  const six1 = rowSlot(LAUNCH - 1)[0] + DIMS.token.r;
  const five0 = rowSlot(LAUNCH)[0] - DIMS.token.r;
  const five1 = rowSlot(10)[0] + DIMS.token.r;
  const stripTop = ROW_Z - DIMS.strip.width / 2;
  const stripBottom = ROW_Z + DIMS.strip.width / 2;
  const boardRight = BOARD_LEFT + BOARD_W;
  const boardBottom = BOARD_TOP + BOARD_D;
  const rowsTop = pocketSlot(0)[1] - DIMS.board.pitch / 2;
  const rows5 = pocketSlot(HELD_ALL - 1)[1] + DIMS.board.pitch / 2;
  const row6 = pocketSlot(LAUNCH - 1)[1];
  return (
    <>
      <div className="fn-tags" data-on={shown === 2 || undefined}>
        <p className="fn-tag fn-tag--end" style={{ left: cm(STRIP_CENTER[0] - DIMS.strip.length / 2), top: cm(stripBottom + 0.45) }}>
          ← Higher score
        </p>
        <p className="fn-tag fn-tag--mid" style={{ left: cm(STRIP_CENTER[0]), top: cm(stripBottom + 0.45) }}>
          Order illustrative
        </p>
        <p className="fn-tag fn-tag--right" style={{ left: cm(STRIP_CENTER[0] + DIMS.strip.length / 2), top: cm(stripBottom + 0.45) }}>
          Lower →
        </p>
      </div>
      <div className="fn-tags" data-on={shown === 3 || undefined}>
        <div className="fn-bracket" style={{ left: cm(six0), width: cm(six1 - six0), top: cm(stripBottom + 0.45) }}>
          <p className="fn-tag">
            {LAUNCH} launch campuses
          </p>
        </div>
        <div className="fn-bracket fn-bracket--up" style={{ left: cm(five0), width: cm(five1 - five0), top: cm(BACK_Z - DIMS.token.r - 0.55) }}>
          <p className="fn-tag">{OTHERS} other candidates</p>
        </div>
        <p className="fn-tag fn-tag--end" style={{ left: cm(STRIP_CENTER[0] - DIMS.strip.length / 2), top: cm(stripTop - 1.25) }}>
          Order illustrative
        </p>
      </div>
      <div className="fn-tags" data-on={shown === 4 || undefined}>
        <div className="fn-bracket fn-bracket--up" style={{ left: cm(rowSlot(LAUNCH)[0] - DIMS.token.r), width: cm(five1 - five0), top: cm(FIVE_Z - DIMS.token.r - 0.55) }}>
          <p className="fn-tag">{OTHERS} other candidates</p>
        </div>
        <div className="fn-vbracket" style={{ left: cm(boardRight + 0.5), top: cm(rowsTop), height: cm(rows5 - rowsTop) }}>
          <p className="fn-tag">
            In all {TESTS}
            <br />
            tests
          </p>
        </div>
        <div className="fn-vbracket fn-vbracket--one" style={{ left: cm(boardRight + 0.5), top: cm(row6 - 0.9), height: cm(1.8) }}>
          <p className="fn-tag">
            {SAME_SIX_TESTS} of {TESTS}
          </p>
        </div>
        {SAME_SIX_COLUMNS.map((t) => (
          <span key={t} className="fn-tick" style={{ left: cm(holeSlot(0, t)[0]), top: cm(boardBottom + 0.25) }} />
        ))}
        <p className="fn-tag" style={{ left: cm(holeSlot(0, 0)[0] - 0.6), top: cm(boardBottom + 0.95) }}>
          Same six on top in {SAME_SIX_TESTS} of {TESTS} tests
        </p>
      </div>
    </>
  );
}

/** Without WebGL: the same arrangement, flat, so the figure still says what the text says. */
function FlatFigure({ state }: { state: number }) {
  const r = DIMS.token.r;
  const six = new Set(RANKED.slice(0, LAUNCH));
  const pos = (i: number): readonly [number, number] | null => {
    const rank = RANKED.indexOf(i);
    if (rank < 0) return state === 0 ? home(i) : null;
    if (state <= 1) return home(i);
    if (state === 2 || (state === 3 && rank < LAUNCH)) return rowSlot(rank);
    if (state === 3) return [rowSlot(rank)[0], BACK_Z];
    if (rank < LAUNCH) return pocketSlot(rank);
    return [rowSlot(rank)[0], FIVE_Z];
  };
  const [rx, rz] = state === 0 ? RULE_HOME : RULE_REST;
  const pad = 6;
  return (
    <svg
      className="fn-flat"
      viewBox={`${-pad} ${-pad} ${REGION_W + 2 * pad} ${REGION_H + 2 * pad + 26}`}
      style={{ left: cm(-pad), top: cm(-pad), width: cm(REGION_W + 2 * pad), height: cm(REGION_H + 2 * pad + 26) }}
      aria-hidden="true"
      focusable="false"
    >
      {state > 0 && (
        <rect
          x={TRAY_CENTER[0] - DIMS.tray.w / 2}
          y={TRAY_CENTER[1] - DIMS.tray.d / 2}
          width={DIMS.tray.w}
          height={DIMS.tray.d}
          rx={0.9}
          className="fn-flat-tray"
        />
      )}
      {state > 0 && pile().map(([x, z], k) => <circle key={`p${k}`} cx={x} cy={z} r={r} className="fn-flat-tok" />)}
      <rect x={rx - DIMS.rule.length / 2} y={rz - DIMS.rule.width / 2} width={DIMS.rule.length} height={DIMS.rule.width} rx={0.3} className="fn-flat-rule" />
      {(state === 2 || state === 3) && (
        <rect
          x={STRIP_CENTER[0] - DIMS.strip.length / 2}
          y={STRIP_CENTER[1] - DIMS.strip.width / 2}
          width={DIMS.strip.length}
          height={DIMS.strip.width}
          className="fn-flat-strip"
        />
      )}
      {state === 4 && (
        <g>
          <rect x={BOARD_CENTER[0] - BOARD_W / 2} y={BOARD_CENTER[1] - BOARD_D / 2} width={BOARD_W} height={BOARD_D} rx={0.55} className="fn-flat-board" />
          {Array.from({ length: LAUNCH * TESTS }, (_, k) => {
            const s = k % LAUNCH;
            const t = Math.floor(k / LAUNCH);
            const [x, z] = holeSlot(s, t);
            return <circle key={`g${k}`} cx={x} cy={z} r={0.55} className={seatHeld(s, t) ? "fn-flat-peg" : "fn-flat-ring"} />;
          })}
        </g>
      )}
      {Array.from({ length: SCHOOLS }, (_, i) => {
        const p = pos(i);
        if (!p) return null;
        return (
          <g key={i}>
            <circle cx={p[0]} cy={p[1]} r={r} className="fn-flat-tok" />
            {state >= 3 && six.has(i) && <circle cx={p[0]} cy={p[1]} r={DIMS.sticker.r} className="fn-flat-sticker" />}
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Chapter: "The funnel". Rifflect's campus screen as counters on the desk: 195 of them, a steel rule
 * that sweeps 184 into a tray, 11 scored in a row, six with stickers, and a peg board of nine tests.
 * Scroll drives it; the numbered buttons reach every state without scrolling.
 *
 * `head={false}` drops the kicker, headline, and case-study link, for the /fbc case page: its own
 * section heading already says it, and the link would point at the page itself.
 */
export function ChapterFunnel({ head = true }: { head?: boolean } = {}) {
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const region = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const api = useRef<FunnelApi | null>(null);
  const lock = useRef<{ until: number; y: number } | null>(null);
  const [state, setState] = useState(0);
  const [settled, setSettled] = useState(0);
  const [near, setNear] = useState(false);
  const [play, setPlay] = useState(false);
  const [introPending, setIntroPending] = useState(true);
  const [count] = useState(() => makeCount(SCHOOLS));
  const reduced = useReducedMotion();
  const dark = useDarkTheme();
  const webgl = useWebGL(FunnelScene);
  const fonts = useDeskFonts(section);

  // Scroll position picks the state; the progress bar follows it continuously.
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const tr = track.current;
      const st = stage.current;
      if (!tr || !st) return;
      const r = tr.getBoundingClientRect();
      const span = Math.max(1, r.height - st.offsetHeight);
      const p = Math.min(1, Math.max(0, -r.top / span));
      if (bar.current) writeStyle(bar.current, "--p", p.toFixed(4), "0.0000");
      if (r.top < innerHeight * 0.5) setPlay(true);
      const l = lock.current;
      if (l) {
        if (performance.now() < l.until && Math.abs(scrollY - l.y) > 3) return;
        lock.current = null;
      }
      setState(stateAt(p));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    // Someone scrolling by hand takes over from a button's scroll.
    const takeOver = () => {
      lock.current = null;
    };
    raf = requestAnimationFrame(read);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    addEventListener("wheel", takeOver, { passive: true });
    addEventListener("touchstart", takeOver, { passive: true });
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      removeEventListener("wheel", takeOver);
      removeEventListener("touchstart", takeOver);
      cancelAnimationFrame(raf);
    };
  }, []);

  // The canvas exists only while the chapter is near the screen.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => setNear(entries.some((e) => e.isIntersecting)), {
      rootMargin: "50% 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const goTo = useCallback(
    (k: number) => {
      const tr = track.current;
      const st = stage.current;
      if (!tr || !st) return;
      const top = scrollY + tr.getBoundingClientRect().top;
      const span = Math.max(1, tr.offsetHeight - st.offsetHeight);
      const y = Math.round(top + span * STOPS[k]);
      lock.current = { until: performance.now() + 1600, y };
      setState(k);
      setPlay(true);
      scrollTo({ top: y, behavior: reduced ? "instant" : "smooth" });
    },
    [reduced],
  );

  const readLayout = useCallback((): FunnelLayout | null => {
    const st = stage.current;
    const rg = region.current;
    if (!st || !rg) return null;
    const sr = st.getBoundingClientRect();
    const rr = rg.getBoundingClientRect();
    if (rr.width === 0) return null;
    return {
      scale: rr.width / REGION_W,
      width: sr.width,
      height: sr.height,
      regionLeft: rr.left - sr.left,
      regionTop: rr.top - sr.top,
    };
  }, []);

  const onSettled = useCallback((k: number) => setSettled(k), []);
  const onCount = useCallback((n: number) => count.set(n), [count]);
  const onIntroDone = useCallback(() => setIntroPending(false), []);

  const scene = webgl === true && fonts !== null && near;
  // Labels appear once the scene has settled on this state; without a scene they follow the state.
  const shown = scene && !reduced ? (settled === state ? state : -1) : state;
  const live = scene && !reduced && state === 1 && settled !== 1;
  const toy = state === 0 ? "Bump the desk" : "Shake the tray";

  return (
    <section
      ref={section}
      className="fn"
      data-section={sectionLabel("funnel")}
      data-headless={!head || undefined}
      aria-labelledby={head ? "fn-title" : undefined}
      aria-label={head ? undefined : "The screen, step by step"}
    >
      {head && <Head variant="flow" />}
      <div ref={track} className="fn-track">
        <div ref={stage} className="fn-stage">
          <div className="dk-mat" aria-hidden="true" />
          <div className="fn-col">
            {head && <Head variant="stage" />}
            <Readout state={state} live={live} count={count} />
            <p className="fn-text" aria-live="polite">
              {STEPS[state].body}
            </p>
            <p className="sr-only">{SUMMARY}</p>
            <div className="fn-controls">
              <ol className="fn-steps" aria-label="Steps of the funnel">
                {STEPS.map((s, k) => (
                  <li key={s.short}>
                    <button
                      type="button"
                      className="fn-step"
                      aria-current={state === k ? "step" : undefined}
                      aria-label={`${String(k + 1).padStart(2, "0")}: ${s.short}`}
                      title={s.short}
                      onClick={() => goTo(k)}
                    >
                      {String(k + 1).padStart(2, "0")}
                    </button>
                  </li>
                ))}
              </ol>
              <p className="fn-step-name" aria-hidden="true">
                {STEPS[state].short}
              </p>
              {webgl && !reduced && (
                <button type="button" className="dk-btn dk-btn--ghost fn-toy" onClick={() => api.current?.bump()}>
                  <span className="dk-btn__icon" aria-hidden="true">
                    ✶
                  </span>
                  {toy}
                </button>
              )}
              <span className="fn-progress" aria-hidden="true">
                <span ref={bar} />
              </span>
            </div>
          </div>

          <div ref={region} className="fn-region" aria-hidden="true">
            {webgl === false && <FlatFigure state={state} />}
            {webgl !== null && <DeskLabels shown={shown} />}
          </div>

          <p className="dk-fig fn-fig" aria-hidden="true">
            {fig("funnel")} / {SCHOOLS} counters, to scale / Positions illustrative
          </p>

          {scene && (
            <div className="fn-canvas-wrap" aria-hidden="true">
              <FunnelScene
                stage={stage}
                readLayout={readLayout}
                fonts={fonts}
                dark={dark}
                reduced={reduced}
                state={state}
                introPending={introPending}
                play={play}
                apiRef={api}
                onSettled={onSettled}
                onCount={onCount}
                onIntroDone={onIntroDone}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
