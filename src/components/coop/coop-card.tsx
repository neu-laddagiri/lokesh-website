"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useReducedMotion } from "@/components/v4/desk/kit/hooks";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import { CARD_STATS, COOP, COOP_MAP, SEARCH_CAPTION } from "@/lib/coop";
import { PROFILE_LINKS, resumeExternalProps } from "@/lib/profile-links";
import type { Quad } from "./coop-arrival";
import "./coop-card.css";
import { CoopCountdown } from "./coop-countdown";
import { CoopBadge, CoopSteps } from "./coop-lanyard";
import { lockScroll } from "./scroll-lock";
import { LOGO } from "./verisk-logo";

/** The map's sheet of paper, while the map itself loads. */
function BlankSheet() {
  return (
    <div className="ce-map" aria-hidden>
      <div className="ce-map__view" />
      <p className="ce-map__caption">{COOP_MAP.officeLabel}</p>
    </div>
  );
}

const loadMap = () => import("./map-panel").then((m) => m.MapPanel);

/** Loaded only for the card, so MapLibre stays out of every page load. */
const MapPanel = guarded(dynamic(loadMap, { ssr: false, loading: BlankSheet }));

/** The film gets the connection to itself for this long; then the card's logo and map come down behind it. */
const FETCH_AFTER = 5000;

/** How long the card takes to fade off the page, in ms (coop-card.css). */
const LEAVE = 240;

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

type Props = {
  open: boolean;
  /** Where the film left its badge on the page; without it, the lanyard comes down from above. */
  badgeFrom: Quad | null;
  /** The card is on screen, so whatever covers it (the film's last frame) can go. */
  onShown: () => void;
  onClose: () => void;
  onReplay: () => void;
};

/**
 * What the co-op film ends on: a modal dialog, full screen, that is the film's own desk. The badge hangs on its
 * lanyard with the days of the interview printed along it, beside the search in four figures, the live map of the
 * office, and a rule from today to the last day.
 */
export function CoopCard({ open, ...rest }: Props) {
  const [present, setPresent] = useState(open);
  if (open && !present) setPresent(true);

  // It mounts closed when the film starts: by the end of that, everything the card shows is here.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      new Image().src = LOGO.src;
      loadMap()
        .then(() => import("maplibre-gl"))
        .catch(() => {});
    }, FETCH_AFTER);
    return () => window.clearTimeout(timer);
  }, []);

  // Closed, it stays for its fade.
  useEffect(() => {
    if (open || !present) return;
    const timer = window.setTimeout(() => setPresent(false), LEAVE);
    return () => window.clearTimeout(timer);
  }, [open, present]);

  return present ? <Desk open={open} {...rest} /> : null;
}

function Desk({ open, badgeFrom, onShown, onClose, onReplay }: Props) {
  const still = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const summaryId = useId();

  // Focus moves into the dialog, and the page behind stops scrolling.
  useEffect(() => {
    if (!open) return;
    dialogRef.current?.focus({ preventScroll: true });
    onShown();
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
  }, [open, onShown, onClose]);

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

  return (
    <div
      ref={dialogRef}
      className="ce"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={summaryId}
      tabIndex={-1}
      data-leaving={open ? undefined : ""}
      data-landing={badgeFrom ? "" : undefined}
      onKeyDown={trapFocus}
    >
      <div className="ce-page">
        <div className="dk-mat" aria-hidden />
        <div className="ce-top">
          <button type="button" className="dk-btn dk-btn--mark ce-close" onClick={onClose} aria-label="Close">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
              <path d="M2.5 2.5l11 11M13.5 2.5l-11 11" />
            </svg>
          </button>
        </div>

        <div className="ce-desk">
          <CoopBadge still={still} from={badgeFrom} />

          <div className="ce-copy">
            <p className="dk-kicker">
              <span className="dk-dot" aria-hidden /> {SEARCH_CAPTION}
            </p>
            <h2 id={titleId} className="ce-title">
              {COOP.heading}
            </h2>
            <p id={summaryId} className="ce-lede">
              {COOP.summary}
            </p>
          </div>

          <dl className="ce-figures">
            {CARD_STATS.map((stat) => (
              <div key={stat.label} data-yes={stat.label === "yes" ? "" : undefined}>
                <dt>{stat.label}</dt>
                <dd>{stat.value}</dd>
              </div>
            ))}
          </dl>

          <CoopSteps />

          <div className="ce-side">
            <MapPanel />
            <CoopCountdown />
          </div>

          <div className="ce-actions">
            <button type="button" className="dk-btn" onClick={onReplay}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M3 12a9 9 0 1 0 3-6.7" />
                <path d="M3 4v5h5" />
              </svg>
              Play the video
            </button>
            <a href={PROFILE_LINKS.resume} {...resumeExternalProps} className="dk-btn">
              View resume<span className="sr-only"> (PDF, opens in a new tab)</span>
            </a>
            <button type="button" className="dk-btn dk-btn--primary" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
