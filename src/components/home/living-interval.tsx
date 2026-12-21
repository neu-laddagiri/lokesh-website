"use client";

import { useEffect, useId, useRef, useState } from "react";
import { REFEREE, signed } from "@/lib/lab/findings";

/**
 * The hero figure: the referee study's real interval, and what it would look
 * like at other sample sizes.
 *
 * - Server HTML and the resting state are the real result (n = 380).
 * - On first view the interval "accumulates": n sweeps up to 380 and the
 *   interval tightens to the real one, so the reader sees why the sample size
 *   matters. Reduced motion skips the sweep.
 * - A range input lets the visitor drag n from 60 to 760 matches (two
 *   seasons). Any state other than 380 is labeled as an illustration: the
 *   interval's half-widths scale with the square root of 380 / n, holding the
 *   estimate and the per-match spread fixed.
 */

const N_REAL = REFEREE.n;
const N_MIN = 60;
const N_MAX = 760;
const LEFT = REFEREE.estimate - REFEREE.lo; // 0.16
const RIGHT = REFEREE.hi - REFEREE.estimate; // 0.18
const DOMAIN = { min: -0.6, max: 0.4 };

/** The smallest n at which an effect this size would clear zero. */
const N_CLEAR = Math.round((N_REAL * Math.pow(RIGHT / Math.abs(REFEREE.estimate), 2)) / 10) * 10;

function boundsAt(n: number) {
  const k = Math.sqrt(N_REAL / n);
  return { lo: REFEREE.estimate - LEFT * k, hi: REFEREE.estimate + RIGHT * k };
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const fmt = (v: number) => (Math.abs(v) < 0.005 ? "0.00" : signed(v));

type Variant = {
  key: "wide" | "narrow";
  width: number;
  x0: number;
  x1: number;
  step: number;
  zeroNote: string;
  low: string;
  high: string;
};

const VARIANTS: readonly Variant[] = [
  {
    key: "wide",
    width: 600,
    x0: 30,
    x1: 570,
    step: 0.2,
    zeroNote: "0 means no difference",
    low: "Home team gets fewer cards",
    high: "Home team gets more",
  },
  {
    key: "narrow",
    width: 342,
    x0: 22,
    x1: 320,
    step: 0.2,
    zeroNote: "0 is no difference",
    low: "Fewer for home",
    high: "More for home",
  },
];

const HEIGHT = 300;
const AXIS_Y = 206;
const CI_Y = 122;

function ticks(step: number) {
  const out: number[] = [];
  for (let v = DOMAIN.min; v <= DOMAIN.max + 1e-9; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

export function LivingInterval() {
  const [n, setN] = useState<number>(N_REAL);
  const [phase, setPhase] = useState<"rest" | "sweep">("rest");
  /** Value under the pointer, for the read-out crosshair (pointer devices only). */
  const [probe, setProbe] = useState<{ key: string; value: number } | null>(null);
  const figRef = useRef<HTMLDivElement>(null);
  const raf = useRef(0);
  const uid = useId();

  // The one authored moment: the interval accumulates on first view.
  useEffect(() => {
    const el = figRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let started = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting || started) return;
        started = true;
        io.disconnect();
        const t0 = performance.now();
        const dur = 2200;
        setPhase("sweep");
        const tick = (now: number) => {
          const t = Math.min(1, (now - t0) / dur);
          // Ease out so the last matches arrive slowly, like the interval itself.
          const e = 1 - Math.pow(1 - t, 3);
          setN(Math.round(N_MIN * 0.5 + (N_REAL - N_MIN * 0.5) * e));
          if (t < 1) raf.current = requestAnimationFrame(tick);
          else setPhase("rest");
        };
        raf.current = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf.current);
    };
  }, []);

  const { lo, hi } = boundsAt(Math.max(n, 20));
  const isReal = n === N_REAL;
  const clears = hi < 0;
  const seasons = n / N_REAL;

  const onSlide = (value: number) => {
    cancelAnimationFrame(raf.current);
    setPhase("rest");
    setN(value);
  };

  return (
    <div ref={figRef} className="living-interval">
      {VARIANTS.map((v) => {
        const x = (value: number) =>
          r1(v.x0 + ((Math.max(DOMAIN.min, Math.min(DOMAIN.max, value)) - DOMAIN.min) / (DOMAIN.max - DOMAIN.min)) * (v.x1 - v.x0));
        const xe = x(REFEREE.estimate);
        const xl = x(lo);
        const xh = x(hi);
        const xz = x(0);
        const id = `${uid}-${v.key}`;
        return (
          <svg
            key={v.key}
            className={`fig fig-${v.key}`}
            viewBox={`0 0 ${v.width} ${HEIGHT}`}
            role="img"
            aria-labelledby={`${id}-t ${id}-d`}
            focusable="false"
            onPointerMove={(event) => {
              if (event.pointerType !== "mouse") return;
              const box = event.currentTarget.getBoundingClientRect();
              const vx = ((event.clientX - box.left) / box.width) * v.width;
              const t = (vx - v.x0) / (v.x1 - v.x0);
              if (t < 0 || t > 1) return setProbe(null);
              setProbe({ key: v.key, value: DOMAIN.min + t * (DOMAIN.max - DOMAIN.min) });
            }}
            onPointerLeave={() => setProbe(null)}
          >
            <title id={`${id}-t`}>Home team yellow cards per match compared with away</title>
            <desc id={`${id}-d`}>
              {`Real result with ${N_REAL} matches: ${signed(REFEREE.estimate)} cards per match, 95 percent interval ${signed(REFEREE.lo)} to ${signed(REFEREE.hi)}. It crosses zero.`}
            </desc>
            <line x1={v.x0} x2={v.x1} y1={AXIS_Y} y2={AXIS_Y} className="fig-axis" />
            {ticks(v.step).map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={AXIS_Y} y2={AXIS_Y + 6} className="fig-tick" />
                <text x={x(t)} y={AXIS_Y + 24} textAnchor="middle" className="fig-num">
                  {t === 0 ? "0" : signed(t, 1)}
                </text>
              </g>
            ))}
            {/* The part of the interval past zero, shaded so "crosses zero" is visible. */}
            <rect
              x={Math.min(xz, xh)}
              y={CI_Y - 22}
              width={Math.max(0, xh - xz)}
              height={44}
              className="fig-overlap"
              opacity={hi > 0 ? 1 : 0}
            />
            <line x1={xz} x2={xz} y1={44} y2={AXIS_Y} className={`fig-zero ${clears ? "is-cleared" : ""}`} />
            <text x={xz} y={36} textAnchor={v.key === "wide" ? "middle" : "end"} className="fig-note">
              {v.zeroNote}
            </text>
            <g className="fig-ci">
              <line x1={xl} x2={xh} y1={CI_Y} y2={CI_Y} />
              <line x1={xl} x2={xl} y1={CI_Y - 12} y2={CI_Y + 12} />
              <line x1={xh} x2={xh} y1={CI_Y - 12} y2={CI_Y + 12} />
            </g>
            <circle cx={xe} cy={CI_Y} r={9} className="fig-pt" />
            {probe && probe.key === v.key ? (
              <g className="fig-probe" aria-hidden>
                <line x1={x(probe.value)} x2={x(probe.value)} y1={44} y2={AXIS_Y} />
                <text
                  x={x(probe.value)}
                  y={AXIS_Y - 10}
                  textAnchor={probe.value > 0.15 ? "end" : probe.value < -0.45 ? "start" : "middle"}
                  className="fig-note"
                >
                  {`${fmt(probe.value)}: ${probe.value >= lo && probe.value <= hi ? "inside" : "outside"} the interval`}
                </text>
              </g>
            ) : null}
            <text x={xe} y={CI_Y - 26} textAnchor="middle" className="fig-est">
              {signed(REFEREE.estimate)}
            </text>
            <text transform={`translate(${xl} ${CI_Y + 34})`} textAnchor="middle" className="fig-num">
              {fmt(lo)}
            </text>
            <text transform={`translate(${xh} ${CI_Y + 34})`} textAnchor="middle" className="fig-num">
              {fmt(hi)}
            </text>
            <text x={v.x0} y={AXIS_Y + 56} className="fig-note">
              {v.low}
            </text>
            <text x={v.x1} y={AXIS_Y + 56} textAnchor="end" className="fig-note">
              {v.high}
            </text>
          </svg>
        );
      })}

      <div className="li-controls">
        <label htmlFor={`${uid}-n`} className="li-label">
          <span>Sample size</span>
          <span className="li-n" aria-hidden>
            <span className="li-tag" style={{ visibility: isReal ? "hidden" : "visible" }}>
              {phase === "sweep" ? "counting" : "illustration"}
            </span>
            n = <span className="li-nval pnum">{n.toLocaleString("en-US")}</span> matches
          </span>
        </label>
        <div className="li-track">
          <input
            id={`${uid}-n`}
            type="range"
            min={N_MIN}
            max={N_MAX}
            step={1}
            value={Math.max(N_MIN, n)}
            onChange={(event) => onSlide(Number(event.target.value))}
            aria-valuetext={`${n} matches${isReal ? ", the real study" : ", illustration"}`}
            style={
              {
                "--fill": `${((Math.max(N_MIN, n) - N_MIN) / (N_MAX - N_MIN)) * 100}%`,
              } as React.CSSProperties
            }
          />
          <div className="li-marks" aria-hidden>
            <button
              type="button"
              tabIndex={-1}
              className="li-mark"
              style={{ left: `${((N_REAL - N_MIN) / (N_MAX - N_MIN)) * 100}%` }}
              onClick={() => onSlide(N_REAL)}
            >
              One season, the real study
            </button>
          </div>
        </div>
      </div>

      {/* Both captions share one grid cell, so the height never jumps between states. */}
      <div className="li-caption" aria-live="polite">
        <p className={isReal ? undefined : "li-off"} aria-hidden={!isReal}>
          <strong>The real result.</strong> At equal fouls, possession, and halftime score, home teams got{" "}
          {Math.abs(REFEREE.estimate).toFixed(2)} fewer yellow cards per match, but the 95% interval runs from{" "}
          {signed(REFEREE.lo)} to {signed(REFEREE.hi)}. It crosses zero, so one season can{"\u2019"}t show bias.{" "}
          <span className="li-hint" style={phase === "rest" ? undefined : { visibility: "hidden" }}>
            Drag the slider to see what more matches would do.
          </span>
        </p>
        <p className={isReal ? "li-off" : undefined} aria-hidden={isReal}>
          <strong>Illustration, not data.</strong> With {n.toLocaleString("en-US")} matches (
          {seasons.toFixed(1)} seasons) and the same estimate and spread, the interval would run from{" "}
          {fmt(lo)} to {fmt(hi)}.{" "}
          {clears
            ? `Past about ${N_CLEAR} matches, an effect this size would clear zero.`
            : `An effect this size needs about ${N_CLEAR} matches to clear zero.`}{" "}
          <button type="button" className="li-reset" tabIndex={isReal ? -1 : 0} onClick={() => onSlide(N_REAL)}>
            Back to the real study
          </button>
        </p>
      </div>
    </div>
  );
}
