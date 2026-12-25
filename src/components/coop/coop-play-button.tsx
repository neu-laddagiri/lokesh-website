"use client";

import { useEffect } from "react";
import { useCoop, warmFilm } from "./coop-provider";
import { FILM_CLOCK, FILM_SECONDS } from "./film/film";
import "./coop-play.css";

/**
 * The co-op film's way in on the home page: it never plays on its own.
 * data-coop-play is where focus returns when the film or the card closes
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
      onPointerEnter={warmFilm}
      onFocus={warmFilm}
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
      <span className="coop-play__time">
        <span aria-hidden className="pnum">{FILM_CLOCK}</span>
        <span className="sr-only">, a {FILM_SECONDS}-second video</span>
      </span>
    </button>
  );
}
