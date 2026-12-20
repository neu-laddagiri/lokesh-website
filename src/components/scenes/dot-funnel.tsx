"use client";

import "./dot-funnel.css";
import { useEffect, useRef, useState } from "react";
import {
  ARIA_LABEL,
  CAPTION,
  COLS,
  DOTS,
  LAUNCH,
  OTHER_CANDIDATES,
  ROWS,
  SCREENED_OUT,
  STEPS,
  TESTS,
  TOTAL,
  seatHeld,
} from "./dot-funnel-data";

const CELL = 40;

/**
 * The final state as plain SVG: six launch campuses among the 195 schools.
 * It is what visitors without scripts and with reduced motion see, and what
 * holds the stage until the canvas takes over (styled as the opening grid).
 */
function FinalField() {
  return (
    <svg
      className="df-svg"
      viewBox={`0 0 ${COLS * CELL} ${ROWS * CELL}`}
      aria-hidden="true"
      focusable="false"
    >
      {DOTS.map((d) => (
        <circle
          key={d.i}
          className={`df-dot df-dot--${d.role}`}
          cx={(d.col + 0.5) * CELL}
          cy={(d.row + 0.5) * CELL}
          r={d.role === "six" ? CELL * 0.22 : CELL * 0.18}
        />
      ))}
    </svg>
  );
}

/** The sensitivity result as a small static grid, for the static reading. */
function StabilityMini() {
  const gap = 16;
  const w = TESTS * gap;
  const h = LAUNCH * gap + 18;
  return (
    <figure className="df-mini">
      <svg viewBox={`0 0 ${w + 8} ${h}`} width={w + 8} height={h} aria-hidden="true" focusable="false">
        {Array.from({ length: TESTS }, (_, j) => (
          <text key={`t${j}`} x={4 + j * gap + gap / 2} y={11} textAnchor="middle" className="df-mini-num">
            {j + 1}
          </text>
        ))}
        {Array.from({ length: LAUNCH }, (_, s) =>
          Array.from({ length: TESTS }, (_, j) => (
            <circle
              key={`${s}-${j}`}
              cx={4 + j * gap + gap / 2}
              cy={18 + s * gap + gap / 2}
              r={4.5}
              className={seatHeld(s, j) ? "df-mini-held" : "df-mini-lost"}
            />
          )),
        )}
      </svg>
      <figcaption>
        Each row is one of the six, each column one test. A hollow dot means another candidate took that seat.
      </figcaption>
    </figure>
  );
}

/**
 * The Rifflect dot funnel: 195 New England schools, a screen down to 11
 * candidates, one score out of 100 each, nine sensitivity tests, and six
 * launch campuses. As the reader scrolls through a pinned stage, a canvas
 * plays the steps (see dot-funnel-engine.ts). Without scripts, or with
 * reduced motion, it is a static figure of the final state beside every step.
 */
export function DotFunnel({ variant = "home" }: { variant?: "home" | "full" }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    // The engine loads once the scene is within a screen of the viewport.
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        import("./dot-funnel-engine").then(({ startFunnel }) => {
          if (cancelled) return;
          stop = startFunnel(root, { variant, onStep: setActive });
        });
      },
      { rootMargin: "100% 0px" },
    );
    io.observe(root);
    return () => {
      cancelled = true;
      io.disconnect();
      stop?.();
    };
  }, [variant]);

  return (
    <div ref={rootRef} className="df" data-variant={variant}>
      <div className="df-track" data-df-track="">
        <div className="df-frame" data-df-frame="">
          <div className="wrap df-inner">
            <div className="df-text" data-df-steps="">
              <div className="df-progress" aria-hidden="true">
                <span className="df-progress-fill" />
              </div>
              <ol className="df-steps">
                {STEPS.map((step, i) => (
                  <li
                    key={step.title}
                    className="df-step"
                    data-active={active === i ? "" : undefined}
                    data-done={active > i ? "" : undefined}
                    style={{ "--k": i } as React.CSSProperties}
                  >
                    <span className="df-mark pnum" aria-hidden="true">
                      {i + 1}
                    </span>
                    <h3 className="df-step-title">{step.title}</h3>
                    <div className="df-step-body">
                      <div className="df-step-inner">
                        {variant === "full" ? (
                          <>
                            <p className="df-body-full">{step.full}</p>
                            {/* Phones pin a smaller frame, so they get the short reading. */}
                            <p className="df-body-short">{step.home}</p>
                          </>
                        ) : (
                          <p>{step.home}</p>
                        )}
                        {i === 3 ? <StabilityMini /> : null}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="df-fig">
              {/* The figure's title: live, it follows the steps; static, it states the result. */}
              <div className="df-readout df-readout--live" aria-hidden="true">
                <p className="df-big pnum" data-df-num="">
                  {TOTAL}
                </p>
                <p className="df-small" data-df-label="">
                  New England schools
                </p>
              </div>
              <div className="df-readout df-readout--static">
                <p className="df-big pnum">{LAUNCH}</p>
                <p className="df-small">launch campuses, from {TOTAL} New England schools</p>
              </div>
              <div className="df-stage" data-df-stage="" role="img" aria-label={ARIA_LABEL}>
                <FinalField />
                <canvas className="df-canvas" data-df-canvas="" aria-hidden="true" />
              </div>
              <div className="df-foot">
                <ul className="df-legend">
                  <li>
                    <span className="df-key df-key--six" aria-hidden="true" />
                    {LAUNCH} launch campuses
                  </li>
                  <li>
                    <span className="df-key df-key--short" aria-hidden="true" />
                    {OTHER_CANDIDATES} other candidates
                  </li>
                  <li>
                    <span className="df-key df-key--out" aria-hidden="true" />
                    {SCREENED_OUT} screened out
                  </li>
                </ul>
                <p className="df-caption">{CAPTION}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
