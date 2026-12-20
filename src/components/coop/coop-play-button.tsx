"use client";

import { useEffect } from "react";
import { useCoop } from "./coop-provider";
import { TIMINGS } from "./intro/timing";
import "./coop-play.css";

/** The intro's running time, from its own timing table: phones (under 640 px) get the shorter cut. */
const WIDE_S = Math.round(TIMINGS.desktop.total);
const NARROW_S = Math.round(TIMINGS.phone.total);
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/**
 * The co-op intro's way in on the home page: it never plays on its own.
 * data-coop-play is where focus returns when the intro or the card closes
 * (PLAY_BUTTON_SELECTOR in the provider).
 */
export function CoopPlayButton() {
  const { playIntro } = useCoop();

  // /?intro=1 plays it on arrival: for testing, and for the command palette on other pages.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("intro") === "1") playIntro();
  }, [playIntro]);

  return (
    <button
      type="button"
      data-coop-play
      aria-haspopup="dialog"
      onClick={(event) => playIntro(event.currentTarget)}
      className="coop-play press"
    >
      <span aria-hidden className="coop-play__glyph">
        <svg width="12" height="12" viewBox="0 0 12 12">
          <path d="M3.2 1.6v8.8L10.4 6z" fill="currentColor" />
        </svg>
      </span>
      <span className="coop-play__label">
        <span className="sr-only">Play: </span>How I landed the Verisk co-op
      </span>
      <span className="coop-play__time coop-play__time--wide">
        <span aria-hidden className="pnum">{clock(WIDE_S)}</span>
        <span className="sr-only">, {WIDE_S} seconds</span>
      </span>
      <span className="coop-play__time coop-play__time--narrow">
        <span aria-hidden className="pnum">{clock(NARROW_S)}</span>
        <span className="sr-only">, {NARROW_S} seconds</span>
      </span>
    </button>
  );
}
