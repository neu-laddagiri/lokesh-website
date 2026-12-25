"use client";

import "../scenes/exhibit-motion.css";
import "./projects.css";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Swap } from "@/components/v4/shell/swap";
import { MC_BREAK_EVEN, MC_EXACT, MC_SPOT } from "@/lib/project-figures";

/**
 * A live Monte Carlo, as a demo of CardEdge's method (not its code): deal the
 * last two cards to a flush draw again and again, estimate the chance of
 * making the flush with a 95% interval, and compare the interval with the
 * pot-odds break-even. The move is "call" only once the whole interval
 * clears break-even.
 *
 * The first run uses a fixed seed, so the server HTML already holds that
 * run's final chart and numbers, and the browser replays that same run. "Run
 * again" deals a new one. The loop pauses offscreen and on the Pause button;
 * under reduced motion each run appears complete, with no tweening.
 */

const SEED = 20261220;
const N0 = 20;
const YMAX = 0.7;
const Z = 1.96;
const COLS = 50;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cumulative flushes made after each deal (index 0 is zero deals). */
function simulate(seed: number, deals: number): Uint32Array {
  const rand = rng(seed);
  const { outs, unseen } = MC_SPOT;
  const cum = new Uint32Array(deals + 1);
  for (let i = 1; i <= deals; i += 1) {
    const a = Math.floor(rand() * unseen);
    let b = Math.floor(rand() * (unseen - 1));
    if (b >= a) b += 1;
    cum[i] = cum[i - 1] + (a < outs || b < outs ? 1 : 0);
  }
  return cum;
}

/** 95% Wilson score interval for a proportion. */
function wilson(hits: number, n: number): [number, number] {
  const p = hits / n;
  const z2 = Z * Z;
  const denom = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denom;
  const half = (Z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return [Math.max(0, center - half), Math.min(1, center + half)];
}

function checkpoints(deals: number): number[] {
  const out: number[] = [];
  const steps = 160;
  for (let k = 0; k <= steps; k += 1) {
    const n = Math.round(N0 * Math.pow(deals / N0, k / steps));
    if (out[out.length - 1] !== n) out.push(n);
  }
  return out;
}

const f1 = (v: number) => v.toFixed(1);
const pctText = (v: number) => `${(v * 100).toFixed(1)}%`;

type Geometry = { x: (n: number) => number; y: (p: number) => number };

function geometry(deals: number): Geometry {
  const l0 = Math.log(N0);
  const span = Math.log(deals) - l0;
  return {
    x: (n) => ((Math.log(n) - l0) / span) * 1000,
    y: (p) => 1000 - (Math.min(p, YMAX) / YMAX) * 1000,
  };
}

/** Line and band paths in a 1000 by 1000 box, up to `upto` deals. */
function paths(cum: Uint32Array, checks: readonly number[], upto: number, g: Geometry) {
  let line = "";
  const top: string[] = [];
  const bottom: string[] = [];
  const pts = checks.filter((n) => n < upto);
  pts.push(upto);
  for (const n of pts) {
    const h = cum[n];
    const [lo, hi] = wilson(h, n);
    const x = f1(g.x(n));
    line += `${line ? "L" : "M"}${x} ${f1(g.y(h / n))}`;
    top.push(`${x} ${f1(g.y(hi))}`);
    bottom.push(`${x} ${f1(g.y(lo))}`);
  }
  return { line, band: `M${top.join("L")}L${bottom.reverse().join("L")}Z` };
}

type Verdict = "call" | "fold" | "wait";

function verdict(lo: number, hi: number): Verdict {
  if (lo > MC_BREAK_EVEN) return "call";
  if (hi < MC_BREAK_EVEN) return "fold";
  return "wait";
}

const MOVE: Record<Verdict, string> = {
  call: "Call: the whole interval is above break-even",
  fold: "Fold: the whole interval is below break-even",
  wait: "Keep dealing: the interval still straddles break-even",
};

type Settled = { n: number; p: number; lo: number; hi: number; verdict: Verdict };

function settle(cum: Uint32Array, n: number): Settled {
  const hits = cum[n];
  const [lo, hi] = wilson(hits, n);
  return { n, p: hits / n, lo, hi, verdict: verdict(lo, hi) };
}

function caption(s: Settled) {
  const be = pctText(MC_BREAK_EVEN);
  const move =
    s.verdict === "call"
      ? `The whole interval sits above the ${be} break-even, so the method says call.`
      : s.verdict === "fold"
        ? `The whole interval sits below the ${be} break-even, so the method says fold.`
        : `The interval still includes the ${be} break-even, so the method says keep dealing.`;
  const exact =
    s.lo <= MC_EXACT && MC_EXACT <= s.hi
      ? `The exact answer, ${pctText(MC_EXACT)}, is inside the interval.`
      : `This run's interval missed the exact answer, ${pctText(MC_EXACT)}, which a 95% interval does about one run in 20.`;
  return `After ${s.n.toLocaleString("en-US")} simulated deals this run's estimate is ${pctText(s.p)}, with a 95% interval from ${pctText(s.lo)} to ${pctText(s.hi)}. ${move} ${exact}`;
}

const DEALING =
  "Dealing now: the estimate wanders at first and settles as deals pile up, while its 95% interval narrows. The move flips to call only when the whole interval clears break-even.";

/** The longest a settled caption runs: an interval that still holds break-even and misses the exact answer. */
const LONGEST_CAPTION = caption({ n: MC_SPOT.deals, p: 0.255, lo: 0.205, hi: 0.305, verdict: "wait" });

const cssVar = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name).trim();
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function MonteCarlo({ variant = "full" }: { variant?: "full" | "mini" }) {
  const full = variant === "full";
  const deals = full ? MC_SPOT.deals : 1000;
  const duration = full ? 5600 : 3800;
  const checks = checkpoints(deals);
  const g = geometry(deals);

  // The seeded first run. The server renders its final state, and the marks the
  // loop redraws keep these values as their React props, so React never
  // overwrites a frame the loop has drawn.
  const [first] = useState(() => {
    const cum = simulate(SEED, deals);
    return { cum, end: settle(cum, deals), paths: paths(cum, checks, deals, g) };
  });
  // The run being dealt, and the last run that finished (the caption states that one).
  const [run, setRun] = useState(() => ({ id: 0, cum: first.cum }));
  const [settled, setSettled] = useState<Settled>(first.end);
  const [paused, setPaused] = useState(false);
  const [dealing, setDealing] = useState(false);

  const rootRef = useRef<HTMLElement>(null);
  const lineRef = useRef<SVGPathElement>(null);
  const bandRef = useRef<SVGPathElement>(null);
  const dotRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const nRef = useRef<HTMLSpanElement>(null);
  const pRef = useRef<HTMLSpanElement>(null);
  const ciRef = useRef<HTMLSpanElement>(null);
  const moveRef = useRef<HTMLSpanElement>(null);
  const fieldRef = useRef<HTMLCanvasElement>(null);
  const loop = useRef({ elapsed: 0, last: 0, frame: 0, visible: false, done: false, drawn: 0, n: 0 });

  /**
   * The deal field: one square per deal, red when the flush came, filled grey
   * when it missed, and a 1 px outline with no fill while still to be dealt.
   */
  const drawField = useEffectEvent((n: number, redraw: boolean) => {
    const canvas = fieldRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const s = loop.current;
    const cell = canvas.width / COLS;
    const size = Math.max(1, Math.round(cell * 0.84));
    const hit = cssVar(canvas, "--estimate");
    const miss = cssVar(canvas, "--rule-strong");
    if (redraw || n < s.drawn) {
      // Every slot first, as an outline, so the field reads as deals still to come.
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const line = Math.max(1, Math.round(canvas.width / (canvas.clientWidth || canvas.width)));
      ctx.strokeStyle = cssVar(canvas, "--rule");
      ctx.lineWidth = line;
      for (let i = 0; i < deals; i += 1) {
        // Inset by half the line, so the outline stays inside the square a deal will fill.
        ctx.strokeRect(
          Math.round((i % COLS) * cell) + line / 2,
          Math.round(Math.floor(i / COLS) * cell) + line / 2,
          size - line,
          size - line,
        );
      }
      s.drawn = 0;
    }
    for (let i = s.drawn; i < n; i += 1) {
      ctx.fillStyle = run.cum[i + 1] - run.cum[i] === 1 ? hit : miss;
      ctx.fillRect(Math.round((i % COLS) * cell), Math.round(Math.floor(i / COLS) * cell), size, size);
    }
    s.drawn = n;
  });

  /** Put every live mark at `n` deals of the current run. */
  const show = useEffectEvent((n: number) => {
    const { line, band } = paths(run.cum, checks, n, g);
    lineRef.current?.setAttribute("d", line);
    bandRef.current?.setAttribute("d", band);
    const s = settle(run.cum, n);
    const left = `${(g.x(n) / 10).toFixed(2)}%`;
    if (dotRef.current) {
      dotRef.current.style.left = left;
      dotRef.current.style.top = `${(g.y(s.p) / 10).toFixed(2)}%`;
    }
    if (barRef.current) {
      barRef.current.style.left = left;
      barRef.current.style.top = `${(g.y(s.hi) / 10).toFixed(2)}%`;
      barRef.current.style.height = `${((g.y(s.lo) - g.y(s.hi)) / 10).toFixed(2)}%`;
    }
    if (nRef.current) nRef.current.textContent = n.toLocaleString("en-US");
    if (pRef.current) pRef.current.textContent = pctText(s.p);
    if (ciRef.current) ciRef.current.textContent = `${pctText(s.lo)} to ${pctText(s.hi)}`;
    if (moveRef.current) moveRef.current.textContent = MOVE[s.verdict];
    drawField(n, false);
    loop.current.n = n;
    if (n === deals) {
      setSettled(s);
      setDealing(false);
    }
  });

  const sizeField = useEffectEvent(() => {
    const canvas = fieldRef.current;
    if (!canvas || !canvas.clientWidth) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round((canvas.clientWidth / COLS) * Math.ceil(deals / COLS) * dpr);
    drawField(loop.current.n, true);
  });

  /** One frame of dealing. Returns whether to keep going. */
  const step = useEffectEvent((now: number): boolean => {
    const s = loop.current;
    if (paused || !s.visible || s.done) return false;
    s.elapsed += Math.min(64, now - (s.last || now));
    s.last = now;
    const t = Math.min(1, s.elapsed / duration);
    show(Math.max(N0, Math.min(deals, Math.round(N0 * Math.pow(deals / N0, t)))));
    if (t >= 1) s.done = true;
    return !s.done;
  });

  const go = useEffectEvent(() => {
    const s = loop.current;
    cancelAnimationFrame(s.frame);
    if (paused || !s.visible || s.done) return;
    s.last = 0;
    const frame = (time: number) => {
      if (step(time)) s.frame = requestAnimationFrame(frame);
    };
    s.frame = requestAnimationFrame(frame);
  });

  /** Deal the current run from its first hands (or all at once under reduced motion). */
  const begin = useEffectEvent(() => {
    const root = rootRef.current;
    const s = loop.current;
    if (!root) return;
    cancelAnimationFrame(s.frame);
    drawField(0, true);
    if (reducedMotion()) {
      s.done = true;
      root.dataset.xp = "rest";
      show(deals);
      return;
    }
    s.elapsed = 0;
    s.done = false;
    setDealing(true);
    show(N0);
    root.dataset.xp = "play";
    go();
  });

  // Arm on mount; deal when the figure scrolls into view; pause when it leaves.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const s = loop.current;
    const reduce = reducedMotion();
    root.dataset.xp = reduce ? "rest" : "wait";
    s.n = reduce ? deals : 0;
    s.done = reduce;
    sizeField();
    let started = reduce;
    const io = new IntersectionObserver(
      (entries) => {
        s.visible = entries.some((entry) => entry.isIntersecting);
        if (s.visible && !started) {
          started = true;
          requestAnimationFrame(() => requestAnimationFrame(() => begin()));
        } else {
          go();
        }
      },
      { threshold: 0.3 },
    );
    io.observe(root);
    const ro = new ResizeObserver(() => sizeField());
    if (fieldRef.current) ro.observe(fieldRef.current);
    // The canvas reads theme colors, so repaint when the theme changes.
    const repaint = () => drawField(loop.current.n, true);
    const mo = new MutationObserver(repaint);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", repaint);
    return () => {
      io.disconnect();
      ro.disconnect();
      mo.disconnect();
      scheme.removeEventListener("change", repaint);
      cancelAnimationFrame(s.frame);
    };
  }, [deals]);

  // A new run starts on the next frame after it is dealt.
  useEffect(() => {
    if (run.id === 0) return;
    const frame = requestAnimationFrame(() => begin());
    return () => cancelAnimationFrame(frame);
  }, [run]);

  // Pause and resume.
  useEffect(() => {
    if (paused) cancelAnimationFrame(loop.current.frame);
    else go();
  }, [paused]);

  const again = () => {
    setPaused(false);
    const seed = Math.floor(Math.random() * 2 ** 31);
    setRun((r) => ({ id: r.id + 1, cum: simulate(seed, deals) }));
  };

  const be = g.y(MC_BREAK_EVEN) / 10;
  const ex = g.y(MC_EXACT) / 10;
  const { end } = first;
  const endLeft = `${(g.x(deals) / 10).toFixed(2)}%`;
  const yTicks = [0, 0.2, 0.4, 0.6];
  const xTicks = full ? [N0, 100, 1000, deals] : [N0, 100, deals];

  return (
    <figure ref={rootRef} className={`pj-mc pj-mc-${variant}`} data-xp="ssr">
      {full ? (
        <header className="pj-fig-head">
          <h2 className="pj-fig-title">A live Monte Carlo: is calling a flush draw worth it?</h2>
          <p className="pj-fig-sub">
            Computed in your browser; each run differs. A demo of the method on a textbook spot, not CardEdge&rsquo;s
            code: you hold a flush draw after the flop (9 outs among 47 unseen cards, two cards to come), and calling
            $10 to win $30 breaks even at {pctText(MC_BREAK_EVEN)}.
          </p>
        </header>
      ) : null}
      <div className={full ? "pj-mc-grid" : "pj-mc-solo"}>
        {full ? (
          <div className="pj-mc-field-wrap" aria-hidden>
            <canvas ref={fieldRef} className="pj-mc-field" />
            <p className="pj-mc-legend">
              <span>One square per deal:</span>
              <span className="pj-mc-item">
                <span className="pj-mc-key is-hit" />
                made the flush
              </span>
              <span className="pj-mc-item">
                <span className="pj-mc-key" />
                missed
              </span>
              <span className="pj-mc-item">
                <span className="pj-mc-key is-empty" />
                not dealt yet
              </span>
            </p>
          </div>
        ) : null}
        <div
          className="pj-mc-chart"
          role="img"
          aria-label={`Estimated chance of making the flush as simulated deals grow from ${N0} to ${deals.toLocaleString("en-US")}, with its 95% interval narrowing. This run ended at ${pctText(settled.p)}, interval ${pctText(settled.lo)} to ${pctText(settled.hi)}, against a break-even of ${pctText(MC_BREAK_EVEN)}. The exact answer is ${pctText(MC_EXACT)}.`}
        >
          <div className="pj-mc-plot">
            {yTicks.map((t) => (
              <span key={t} className="pj-mc-gy" style={{ top: `${g.y(t) / 10}%` }}>
                <span className="pj-mc-ty">{t === 0 ? "0" : `${Math.round(t * 100)}%`}</span>
              </span>
            ))}
            <svg className="pj-mc-svg" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden focusable="false">
              <path ref={bandRef} className="pj-mc-band xm-fade" d={first.paths.band} />
              <line className="pj-mc-exact" x1="0" x2="1000" y1={ex * 10} y2={ex * 10} />
              <line className="pj-mc-be" x1="0" x2="1000" y1={be * 10} y2={be * 10} />
              <path ref={lineRef} className="pj-mc-line xm-fade" d={first.paths.line} />
            </svg>
            <span
              ref={barRef}
              className="pj-mc-ci xm-fade"
              style={{
                left: endLeft,
                top: `${(g.y(end.hi) / 10).toFixed(2)}%`,
                height: `${((g.y(end.lo) - g.y(end.hi)) / 10).toFixed(2)}%`,
              }}
            />
            <span ref={dotRef} className="pj-mc-dot xm-fade" style={{ left: endLeft, top: `${(g.y(end.p) / 10).toFixed(2)}%` }} />
            <span className="pj-mc-label is-exact" style={{ top: `${ex}%` }}>
              Exact {pctText(MC_EXACT)}
            </span>
            <span className="pj-mc-label is-be" style={{ top: `${be}%` }}>
              Break-even {pctText(MC_BREAK_EVEN)}
            </span>
          </div>
          <div className="pj-mc-xaxis" aria-hidden>
            {xTicks.map((t) => (
              <span key={t} style={{ left: `${g.x(t) / 10}%` }}>
                {t.toLocaleString("en-US")}
              </span>
            ))}
          </div>
          <p className="pj-mc-xtitle">Simulated deals, log scale. Band: 95% interval.</p>
        </div>
      </div>

      <dl className="pj-mc-readout">
        <div>
          <dt>Deals</dt>
          <dd>
            <span ref={nRef} className="xm-fade">{deals.toLocaleString("en-US")}</span>
          </dd>
        </div>
        <div>
          <dt>Estimate</dt>
          <dd>
            <span ref={pRef} className="xm-fade">{pctText(end.p)}</span>
          </dd>
        </div>
        <div>
          <dt>95% interval</dt>
          <dd>
            <span ref={ciRef} className="xm-fade">
              {pctText(end.lo)} to {pctText(end.hi)}
            </span>
          </dd>
        </div>
        {full ? (
          <div className="pj-mc-move">
            <dt>Move</dt>
            <dd>
              <span ref={moveRef} className="xm-fade">{MOVE[end.verdict]}</span>
            </dd>
          </div>
        ) : null}
      </dl>

      {full ? (
        <div className="pj-mc-controls">
          <button
            type="button"
            className="pj-btn press"
            onClick={() => setPaused((p) => !p)}
            aria-pressed={paused}
            disabled={!dealing}
          >
            <Swap on={paused} a="Pause" b="Resume" />
          </button>
          <button type="button" className="pj-btn press" onClick={again}>
            Run again
          </button>
        </div>
      ) : null}

      <figcaption className={full ? "pj-fig-cap pj-fig-cap--stack" : "xp-cap"}>
        {!full ? (
          "A live demo of the method: computed in your browser; each run differs."
        ) : (
          <>
            <span>{dealing ? DEALING : caption(settled)}</span>
            {/* The longest the words can run, unseen in the same cell: the caption keeps its height (and the page
                below it its place) whatever it says. */}
            <span className="pj-cap-room" aria-hidden="true">
              {DEALING}
            </span>
            <span className="pj-cap-room" aria-hidden="true">
              {LONGEST_CAPTION}
            </span>
          </>
        )}
      </figcaption>
    </figure>
  );
}
