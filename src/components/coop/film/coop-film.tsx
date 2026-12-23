"use client";

import { useEffect, useRef, useState } from "react";
import { lockScroll } from "../scroll-lock";
import { FILM, FILM_SECONDS, TALL_CUT } from "./film";
import "./coop-film.css";

type Props = {
  /** The film ran to its end, or was skipped: the provider shows the card with the same story in text. */
  onDone: () => void;
};

/**
 * The co-op search film, full screen over the page. It plays on its own unless the visitor asks for reduced motion;
 * then it waits on its poster for a press of play. Skip, Esc, the end of the film and a file that won't load all
 * land on the card.
 */
export function CoopFilm({ onDone }: Props) {
  const [cut] = useState(() => (window.matchMedia(TALL_CUT).matches ? FILM.tall : FILM.wide));
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const skipRef = useRef<HTMLButtonElement>(null);

  // Skip is focused first, and the page behind stops scrolling.
  useEffect(() => {
    skipRef.current?.focus({ preventScroll: true });
    return lockScroll();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onDone();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDone]);

  return (
    <div className="cf-root" role="dialog" aria-modal="true" aria-label="How I landed the Verisk co-op, a video">
      <p className="sr-only">
        A {FILM_SECONDS}-second video of my fall 2026 co-op search, with no sound. Every number in it is on the card that
        follows, which Skip opens straight away.
      </p>
      <video
        className="cf-video"
        width={cut.width}
        height={cut.height}
        poster={cut.poster}
        autoPlay={!still}
        muted
        playsInline
        controls
        preload="auto"
        onEnded={onDone}
        onError={onDone}
      >
        <source src={cut.src} type="video/mp4" />
        <track kind="captions" src={FILM.captions} srcLang="en" label="English" />
      </video>
      <button ref={skipRef} type="button" className="cf-skip" onClick={onDone}>
        Skip<span className="sr-only"> the video</span>
      </button>
    </div>
  );
}
