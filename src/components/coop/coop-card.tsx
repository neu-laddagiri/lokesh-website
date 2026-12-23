"use client";

import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "framer-motion";
import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { CARD_STATS, COOP, TIMELINE } from "@/lib/coop";
import { PROFILE_LINKS, resumeExternalProps } from "@/lib/profile-links";
import "./coop.css";
import { CoopCountdown } from "./coop-countdown";
import type { Camera } from "./intro/coop-map";
import { lockScroll } from "./scroll-lock";
import { Snowfall } from "./snowfall";
import { VeriskLogoPlate } from "./verisk-logo";

/** Loaded only when the card opens, so MapLibre stays out of every page load. */
const MapPanel = dynamic(() => import("./map-panel").then((m) => m.MapPanel), { ssr: false });

export type CardEntrance = "fade" | "handoff";

type Props = {
  open: boolean;
  /** "handoff" when the intro shrinks its map onto the map panel; "fade" everywhere else. */
  entrance: CardEntrance;
  /** The intro's camera for the map panel to pick up. */
  handoff: Camera | null;
  /** The intro's logo is still flying onto the card. */
  logoPending: boolean;
  /** The intro has let go of the map panel's area. */
  revealMap: boolean;
  onPanelReady: () => void;
  onClose: () => void;
  onReplay: () => void;
};

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
const EASE = [0.22, 1, 0.36, 1] as const;

/** Controls are 44 px tall with an 8 px radius (DESIGN.md). */
const QUIET_BUTTON =
  "press inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-rule px-4 text-[15px] font-bold text-ink transition-colors duration-150 hover:border-rule-strong hover:bg-paper-2";

const TOP_BUTTON =
  "press inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-rule bg-paper px-4 text-[15px] font-bold text-ink transition-colors duration-150 hover:bg-paper-2";

function ReplayIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 4v5h5" />
    </svg>
  );
}

function PauseIcon({ paused }: { paused: boolean }) {
  return paused ? (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M7 4.5v15l12.5-7.5z" />
    </svg>
  ) : (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <rect x="5.5" y="4.5" width="4.5" height="15" rx="1" />
      <rect x="14" y="4.5" width="4.5" height="15" rx="1" />
    </svg>
  );
}

/** Pause (snow and the map's turn) and close. Rendered in one place per layout, so only one set is ever focusable. */
function Controls({
  className,
  paused,
  showPause,
  onPause,
  onClose,
}: {
  className: string;
  paused: boolean;
  showPause: boolean;
  onPause: () => void;
  onClose: () => void;
}) {
  return (
    <div className={className}>
      {showPause && (
        <button type="button" onClick={onPause} aria-pressed={paused} className={TOP_BUTTON}>
          <PauseIcon paused={paused} />
          {paused ? "Play motion" : "Pause motion"}
        </button>
      )}
      <button type="button" onClick={onClose} aria-label="Close announcement" className={`${TOP_BUTTON} w-11 px-0`}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}

/**
 * The co-op announcement: a modal dialog with the card, the live map of the
 * office, and a countdown to the first day, over light snow. The intro lands
 * on it, Skip lands on it, and with reduced motion the play button opens it
 * directly.
 */
export function CoopCard({ open, entrance, handoff, logoPending, revealMap, onPanelReady, onClose, onReplay }: Props) {
  const reduceMotion = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const summaryId = useId();
  const [paused, setPaused] = useState(false);

  // Focus moves into the dialog, and the page behind stops scrolling.
  useEffect(() => {
    if (!open) return;
    dialogRef.current?.focus({ preventScroll: true });
    const unlock = lockScroll();
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unlock();
    };
  }, [open, onClose]);

  /** Tab and Shift+Tab cycle inside the dialog. */
  const trapFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab" || !dialogRef.current) return;
    // Visible ones only: getClientRects is empty under display: none, and unlike offsetParent it counts fixed elements.
    const items = [...dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === dialogRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  /** A click on the empty space around the panels closes, like a backdrop. */
  const closeOnEmpty = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) onClose();
  };

  const handoffIn = entrance === "handoff" && !reduceMotion;
  const rise = (delay: number) =>
    reduceMotion
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.18 } }
      : handoffIn
        ? { initial: { opacity: 0, y: 48 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.9, delay, ease: EASE } }
        : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.34, delay: delay * 0.4, ease: EASE } };

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {open && (
          <motion.div
            key="coop-card"
            className="fixed inset-0 z-[110]"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: reduceMotion ? 0.12 : 0.22 } }}
          >
            <motion.div
              aria-hidden
              className="absolute inset-0 bg-[rgb(18_20_23/0.52)] dark:bg-[rgb(0_0_0/0.6)]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: reduceMotion ? 0.15 : 0.5 }}
            />
            <Snowfall paused={paused} />

            <div
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              aria-describedby={summaryId}
              tabIndex={-1}
              onKeyDown={trapFocus}
              onClick={closeOnEmpty}
              className="absolute inset-0 overflow-y-auto overscroll-contain outline-none"
            >
              {/* Phones: pinned to the top right, above the map. Wider: in the card's header row (below). */}
              <Controls
                className="fixed top-3 right-3 z-20 flex gap-2 sm:right-5 md:hidden"
                paused={paused}
                showPause={!reduceMotion}
                onPause={() => setPaused((value) => !value)}
                onClose={onClose}
              />

              <div onClick={closeOnEmpty} className="flex min-h-full items-center justify-center px-3 pt-[4.5rem] pb-6 sm:px-6 md:py-8">
                <div
                  onClick={closeOnEmpty}
                  className="grid w-full max-w-[560px] grid-cols-1 gap-3 md:max-w-[1040px] md:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] md:grid-rows-[auto_1fr] md:gap-4"
                >
                  {/* The card comes first for screen readers and the keyboard; the grid places it. */}
                  <motion.article
                    {...rise(0.12)}
                    className="relative order-2 flex flex-col overflow-hidden rounded-xl border border-rule bg-paper shadow-pop md:order-none md:col-start-1 md:row-span-2 md:row-start-1 md:max-h-[calc(100svh-4rem)]"
                  >
                    <div className="min-h-0 flex-1 px-6 pt-6 pb-5 sm:px-8 sm:pt-8 sm:pb-6 md:overflow-y-auto md:overscroll-contain">
                      <div className="mb-6 flex items-start justify-between gap-4">
                        <VeriskLogoPlate height={46} slot hidden={logoPending} />
                        <Controls
                          className="-mt-1 -mr-1 hidden gap-2 md:flex"
                          paused={paused}
                          showPause={!reduceMotion}
                          onPause={() => setPaused((value) => !value)}
                          onClose={onClose}
                        />
                      </div>
                      <h2
                        id={titleId}
                        className="text-[clamp(1.75rem,1.2rem+2vw,2.5rem)] leading-[1.05] font-bold tracking-[-0.025em] text-balance text-ink"
                      >
                        {COOP.heading}
                      </h2>
                      <p className="mt-3 text-[17px] text-ink">{COOP.title}</p>
                      <p className="mt-0.5 text-[15px] text-graphite">{COOP.placeAndDates}</p>
                      <p id={summaryId} className="mt-4 max-w-[40em] font-serif text-[18px] leading-[1.55] text-ink">
                        {COOP.summary}
                      </p>

                      <dl className="mt-6 grid grid-cols-2 border-t border-rule">
                        {CARD_STATS.map((stat, i) => (
                          <div
                            key={stat.label}
                            className={`flex flex-col border-b border-rule py-3.5 ${i % 2 === 0 ? "border-r pr-4" : "pl-4"}`}
                          >
                            <dt className="order-2 mt-1 text-[14px] leading-snug text-graphite">{stat.label}</dt>
                            <dd className={`pnum order-1 text-[32px] leading-none font-bold tracking-[-0.02em] ${stat.label === "yes" ? "text-estimate" : "text-ink"}`}>
                              {stat.value}
                            </dd>
                          </div>
                        ))}
                      </dl>

                      <ol className="mt-6 space-y-2" aria-label="How it went">
                        {TIMELINE.map((step, i) => {
                          const last = i === TIMELINE.length - 1;
                          return (
                            <li key={`${step.iso}-${step.label}`} className="relative flex gap-3">
                              <span aria-hidden className="relative mt-[8px] flex w-2 shrink-0 justify-center">
                                <span className={`h-2 w-2 rounded-full ${last ? "bg-estimate" : "bg-ink"}`} />
                                {!last && <span className="absolute top-3 h-[calc(100%+0.25rem)] w-px bg-rule-strong" />}
                              </span>
                              <time dateTime={step.iso} className="tnum w-14 shrink-0 text-[15px] leading-[1.5] font-bold text-ink">
                                {step.date}
                              </time>
                              <span className="text-[15px] leading-[1.5] text-ink-2">{step.label}</span>
                            </li>
                          );
                        })}
                      </ol>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 border-t border-rule px-6 py-4 sm:px-8 sm:py-5">
                      <button type="button" onClick={onReplay} className={QUIET_BUTTON}>
                        <ReplayIcon />
                        Play the video
                      </button>
                      <a href={PROFILE_LINKS.resume} {...resumeExternalProps} className={QUIET_BUTTON}>
                        View resume<span className="sr-only"> (PDF, opens in a new tab)</span>
                      </a>
                      <button
                        type="button"
                        onClick={onClose}
                        className="press ml-auto inline-flex min-h-11 items-center justify-center rounded-lg bg-ink px-5 text-[15px] font-bold text-paper transition-colors duration-150 hover:bg-ink-2"
                      >
                        Close
                      </button>
                    </div>
                  </motion.article>

                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: handoffIn ? 0.6 : 0.3 }}
                    className="order-1 md:order-none md:col-start-2 md:row-start-1"
                  >
                    <MapPanel paused={paused} handoff={handoff} reveal={revealMap} onReady={onPanelReady} />
                  </motion.div>

                  <motion.div {...rise(0.28)} className="order-3 md:order-none md:col-start-2 md:row-start-2 md:self-end">
                    <CoopCountdown />
                  </motion.div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
