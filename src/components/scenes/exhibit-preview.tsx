"use client";

import "./exhibit-motion.css";
import "./exhibit-preview.css";
import type { CSSProperties } from "react";
import { cs3200 } from "@/lib/courses/cs3200";
import { REFEREE, REFEREE_AXIS, RIFFLECT, SEC, signed } from "@/lib/lab/findings";
import { CFPB_PRODUCTS } from "@/lib/project-figures";
import { useExhibitMotion } from "./exhibit-motion";

/**
 * A small live figure per home finding, about 268 px wide: in the floating
 * card that follows the cursor on desktop, inline in the row on phones, and
 * beside each study on /projects. Each one animates when it mounts or scrolls
 * into view, then rests on the real values. The server HTML is the final
 * state; reduced motion shows it with no tweening (see exhibit-motion.ts).
 *
 * ids: "cfpb" | "referee" | "rifflect" | "rate-shifts" | "sec"
 */
export function ExhibitPreview({ id }: { id: string }) {
  switch (id) {
    case "cfpb":
      return <CfpbPreview />;
    case "referee":
      return <RefereePreview />;
    case "rifflect":
      return <RifflectPreview />;
    case "rate-shifts":
      return <RateShiftsPreview />;
    case "sec":
      return <SecPreview />;
    default:
      return null;
  }
}

type Vars = CSSProperties & Record<`--${string}`, string | number>;

const r1 = (n: number) => Math.round(n * 10) / 10;

/* ---------- CFPB: what 35,000 complaints were about ---------- */

const CFPB_MAX = 30;

function CfpbPreview() {
  const ref = useExhibitMotion<HTMLElement>();
  const label = `Share of 35,000 complaints by product: ${CFPB_PRODUCTS.map((p) => `${p.label} ${p.pct}%`).join(", ")}. The top three hold over 82%.`;
  return (
    <figure ref={ref} className="xp" data-xp="ssr">
      <div className="xp-bars" role="img" aria-label={label}>
        <span className="xp-zero" aria-hidden />
        {CFPB_PRODUCTS.map((p, i) => {
          const w = r1((p.pct / CFPB_MAX) * 100);
          return (
            <div key={p.short} className="xp-row">
              <span className="xp-row-l">{p.short}</span>
              <span className="xp-track">
                <span
                  className={`xp-bar xm-x${p.top ? " is-hi" : ""}`}
                  style={{ width: `${w}%`, "--d": `${i * 45}ms` } as Vars}
                />
                <span
                  className={`xp-val xm-fade${p.top ? " is-hi" : ""}`}
                  style={{ left: `${w}%`, "--d": `${200 + i * 45}ms` } as Vars}
                  data-count={p.pct}
                  data-dec={1}
                  data-suffix="%"
                  data-delay={i * 45}
                  data-ms={900}
                >
                  {p.pct.toFixed(1)}%
                </span>
              </span>
            </div>
          );
        })}
        <div className="xp-axis" aria-hidden>
          <span>0</span>
          <span>{CFPB_MAX}%</span>
        </div>
      </div>
      <figcaption className="xp-cap">Share of the 35,000 complaints by product. The top three hold over 82%.</figcaption>
    </figure>
  );
}

/* ---------- Referee: an interval lands across zero ---------- */

function RefereePreview() {
  const ref = useExhibitMotion<HTMLElement>();
  const { min, max } = REFEREE_AXIS;
  const x = (v: number) => r1(((v - min) / (max - min)) * 100);
  const xe = x(REFEREE.estimate);
  const xl = x(REFEREE.lo);
  const xh = x(REFEREE.hi);
  const x0 = x(0);
  // The interval grows out of the point estimate in both directions.
  const origin = r1(((xe - xl) / (xh - xl)) * 100);
  const ticks = [min, -0.2, 0, max];
  return (
    <figure ref={ref} className="xp" data-xp="ssr">
      <div
        className="xp-ref"
        role="img"
        aria-label={`Home minus away yellow cards per match: ${signed(REFEREE.estimate)}, with a ${REFEREE.level}% interval from ${signed(REFEREE.lo)} to ${signed(REFEREE.hi)}. The interval crosses zero.`}
      >
        <span className="xp-ref-zero" style={{ left: `${x0}%` }} aria-hidden />
        <span className="xp-ref-note xm-fade" style={{ left: `${x0}%`, "--d": "200ms" } as Vars}>
          no difference
        </span>
        <span
          className="xp-ref-ci xm-x"
          style={{ left: `${xl}%`, width: `${r1(xh - xl)}%`, transformOrigin: `${origin}% 50%`, "--d": "380ms", "--t": "800ms" } as Vars}
        />
        <span className="xp-ref-pt xm-drop" style={{ left: `${xe}%`, "--t": "520ms" } as Vars} />
        <span className="xp-ref-est xm-fade" style={{ left: `${xe}%`, "--d": "260ms" } as Vars}>
          {signed(REFEREE.estimate)}
        </span>
        <span className="xp-ref-end is-lo xm-fade" style={{ left: `${xl}%`, "--d": "900ms" } as Vars}>
          {signed(REFEREE.lo)}
        </span>
        <span className="xp-ref-end is-hi xm-fade" style={{ left: `${xh}%`, "--d": "900ms" } as Vars}>
          {signed(REFEREE.hi)}
        </span>
        <span className="xp-ref-axis" aria-hidden />
        {ticks.map((t) => (
          <span key={t} className="xp-ref-tick" style={{ left: `${x(t)}%` }} aria-hidden>
            {t === 0 ? "0" : signed(t, 1)}
          </span>
        ))}
      </div>
      <figcaption className="xp-cap">
        Home minus away, yellow cards per match, with the {REFEREE.level}% interval. It crosses zero.
      </figcaption>
    </figure>
  );
}

/* ---------- Rifflect: 195 dots filter to 11, then 6 ---------- */

const COLS = 15;
const ROWS = 13;
const STEP = 8;

/** A fixed shuffle, so the server and the browser pick the same dots. */
function seededOrder(count: number, seed: number): number[] {
  let s = seed >>> 0;
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

const ORDER = seededOrder(RIFFLECT.schools, 2026);
const CANDIDATES = new Set(ORDER.slice(0, RIFFLECT.shortlist));
const LAUNCH = new Set(ORDER.slice(0, RIFFLECT.launch));

function RifflectPreview() {
  const ref = useExhibitMotion<HTMLElement>();
  return (
    <figure ref={ref} className="xp" data-xp="ssr">
      <div
        className="xp-rif"
        role="img"
        aria-label={`${RIFFLECT.schools} New England schools screened to ${RIFFLECT.shortlist} candidates, then ${RIFFLECT.launch} launch campuses. One dot per school.`}
      >
        <svg className="xp-rif-dots" viewBox={`0 0 ${COLS * STEP} ${ROWS * STEP}`} aria-hidden focusable="false">
          {Array.from({ length: RIFFLECT.schools }, (_, i) => {
            const col = i % COLS;
            const row = Math.floor(i / COLS);
            const kind = LAUNCH.has(i) ? " is-launch" : CANDIDATES.has(i) ? " is-cand" : "";
            return (
              <circle
                key={i}
                className={`xp-dot${kind}`}
                cx={col * STEP + STEP / 2}
                cy={row * STEP + STEP / 2}
                r={2.6}
                style={{ "--d": `${(col + row) * 14}ms` } as Vars}
              />
            );
          })}
        </svg>
        <ul className="xp-rif-leg">
          <li className="xm-fade" style={{ "--d": "0ms" } as Vars}>
            <span className="xp-sw is-all" aria-hidden />
            <b className="pnum">{RIFFLECT.schools}</b> screened
          </li>
          <li className="xm-fade" style={{ "--d": "900ms" } as Vars}>
            <span className="xp-sw is-cand" aria-hidden />
            <b className="pnum">{RIFFLECT.shortlist}</b> candidates
          </li>
          <li className="xm-fade" style={{ "--d": "1500ms" } as Vars}>
            <span className="xp-sw is-launch" aria-hidden />
            <b className="pnum">{RIFFLECT.launch}</b> launch campuses
          </li>
        </ul>
      </div>
      <figcaption className="xp-cap">One dot per school, in no order. Names stay with the client.</figcaption>
    </figure>
  );
}

/* ---------- Rate Shifts: how many of ten funds trimmed the sectors ---------- */

const FUNDS = cs3200.featured.exhibits[0].rows;

function RateShiftsPreview() {
  const ref = useExhibitMotion<HTMLElement>();
  const rows = [
    { label: "Share in tech, real estate, and utilities fell", count: FUNDS[0].count, of: FUNDS[0].of, hi: true },
    { label: "Same, at December 31 prices (trades only)", count: FUNDS[1].count, of: FUNDS[1].of, hi: false },
  ];
  return (
    <figure ref={ref} className="xp" data-xp="ssr">
      <div
        className="xp-rs"
        role="img"
        aria-label={`In ${rows[0].count} of ${rows[0].of} funds, the share in tech, real estate, and utilities fell from December 31 to June 30; ${rows[1].count} of ${rows[1].of} at December 31 prices, so only trades count.`}
      >
        {rows.map((row, r) => (
          <div key={row.label} className="xp-rs-row">
            <p className="xp-rs-l">{row.label}</p>
            <div className="xp-rs-line">
              <span className="xp-rs-cells" aria-hidden>
                {Array.from({ length: row.of }, (_, i) => (
                  <span
                    key={i}
                    className={`xp-cell${i < row.count ? ` is-on xm-pop${row.hi ? " is-hi" : ""}` : ""}`}
                    style={{ "--d": `${r * 500 + i * 90}ms`, "--t": "480ms" } as Vars}
                  />
                ))}
              </span>
              <span className="xp-rs-n">
                <b className="pnum">{row.count}</b> of {row.of}
              </span>
            </div>
          </div>
        ))}
      </div>
      <figcaption className="xp-cap">One square per fund, 13F holdings from December 31 to June 30, 2026.</figcaption>
    </figure>
  );
}

/* ---------- SEC: the share of variance that spending explains ---------- */

function SecPreview() {
  const ref = useExhibitMotion<HTMLElement>();
  const pct = r1(SEC.r2 * 100);
  return (
    <figure ref={ref} className="xp" data-xp="ssr">
      <div
        className="xp-sec"
        role="img"
        aria-label={`Athletic department spending explains ${pct.toFixed(1)}% of the variance in final SEC standings, on a scale from 0 to 100%. p = ${SEC.p}, n = ${SEC.n} program-seasons.`}
      >
        <p className="xp-sec-top">
          <span className="xp-sec-big pnum" data-count={pct} data-dec={1} data-suffix="%" data-ms={1100}>
            {pct.toFixed(1)}%
          </span>
          <span className="xp-sec-what">of the variance in final standings, explained by athletic spending</span>
        </p>
        <div className="xp-sec-bar" aria-hidden>
          <span className="xp-sec-fill xm-x" style={{ width: `${pct}%`, "--t": "1100ms" } as Vars} />
        </div>
        <div className="xp-sec-scale" aria-hidden>
          <span>0%</span>
          <span>100%</span>
        </div>
        <p className="xp-sec-stats xm-fade" style={{ "--d": "700ms" } as Vars}>
          p = {SEC.p}, n = {SEC.n} program-seasons
        </p>
      </div>
      <figcaption className="xp-cap">Significant, but weak: {(100 - pct).toFixed(1)}% of the variance is left unexplained.</figcaption>
    </figure>
  );
}
