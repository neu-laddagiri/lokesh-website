"use client";

import { useEffect, useRef, useState } from "react";
import type { Quad } from "../coop-arrival";
import { holdPage, lockScroll } from "@/components/shell/layer";
import { FILM, FILM_SECONDS, TALL_CUT } from "./film";
import "./coop-film.css";

/** How long the last frame takes to fade into the card behind it, in ms (coop-film.css). */
const FADE = 450;

type Props = {
  /** The film has ended or been skipped, and holds its frame until the card is up. */
  done: boolean;
  /** The card is up behind the film: fade into it. */
  leaving: boolean;
  /**
   * The film ran to its end, or was skipped: the provider shows the card with the same story in text. At the end the
   * badge is on screen, and this says where its corners are.
   */
  onDone: (badge: Quad | null) => void;
  /** The film has faded out. */
  onGone: () => void;
};

/** Where the last frame's badge is on the page, with the film fitted whole inside its box. */
function badgeOnPage(video: HTMLVideoElement, cut: (typeof FILM)["wide" | "tall"]): Quad {
  const box = video.getBoundingClientRect();
  const scale = Math.min(box.width / cut.width, box.height / cut.height);
  const left = box.left + (box.width - cut.width * scale) / 2;
  const top = box.top + (box.height - cut.height * scale) / 2;
  return cut.badge.map(([x, y]) => [left + x * scale, top + y * scale] as const);
}

/**
 * The co-op search film, full screen over the page. It plays on its own unless the visitor asks for reduced motion;
 * then it waits on its poster for a press of play. Skip, Esc, the end of the film and a file that won't load all
 * land on the card.
 */
export function CoopFilm({ done, leaving, onDone, onGone }: Props) {
  const [cut] = useState(() => (window.matchMedia(TALL_CUT).matches ? FILM.tall : FILM.wide));
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const rootRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Skip is focused first, and the page behind stops scrolling.
  useEffect(() => {
    skipRef.current?.focus({ preventScroll: true });
    const unlock = lockScroll();
    const letGo = rootRef.current && holdPage(rootRef.current);
    return () => {
      letGo?.();
      unlock();
    };
  }, []);

  useEffect(() => {
    if (done) {
      videoRef.current?.pause();
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onDone(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [done, onDone]);

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(onGone, still ? 0 : FADE);
    return () => window.clearTimeout(timer);
  }, [leaving, still, onGone]);

  return (
    <div
      ref={rootRef}
      className="cf-root"
      role="dialog"
      aria-modal="true"
      aria-label="How I landed the Verisk co-op, a video"
      aria-hidden={done || undefined}
      data-done={done || undefined}
      data-leaving={leaving || undefined}
    >
      <p className="sr-only">
        A {FILM_SECONDS}-second video of my fall 2026 co-op search, with no sound. Every number in it is on the card that
        follows, which Skip opens straight away.
      </p>
      <video
        ref={videoRef}
        className="cf-video"
        width={cut.width}
        height={cut.height}
        poster={cut.poster}
        autoPlay={!still}
        muted
        playsInline
        controls={!done}
        preload="auto"
        onEnded={(event) => onDone(badgeOnPage(event.currentTarget, cut))}
        onError={() => onDone(null)}
      >
        <source src={cut.src} type="video/mp4" />
        <track kind="captions" src={FILM.captions} srcLang="en" label="English" />
      </video>
      <button ref={skipRef} type="button" className="cf-skip" onClick={() => onDone(null)}>
        Skip<span className="sr-only"> the video</span>
      </button>
    </div>
  );
}
