"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Quad } from "../coop-arrival";
import { holdPage, lockScroll } from "@/components/shell/layer";
import { FILM, FILM_SECONDS, TALL_CUT } from "./film";
import "./coop-film.css";

/** How long the last frame takes to fade into the card behind it, in ms (coop-film.css). */
const FADE = 450;

/** How long the film takes to grow out of the button that started it, in ms, and how it does. */
const GROW = 640;
const CURVE = "cubic-bezier(0.5, 0, 0.1, 1)";

/** A button as it stands on the screen: its box, its corners and its colour. */
type Shape = { x: number; y: number; w: number; h: number; round: number; color: string };

/** Null when there is no button to grow out of: none was pressed, or it has gone or left the screen since. */
function shapeOf(button: HTMLElement | null): Shape | null {
  const b = button?.getBoundingClientRect();
  if (!button || !b?.width || b.bottom < 0 || b.top > innerHeight) return null;
  const css = getComputedStyle(button);
  const round = Math.min(parseFloat(css.borderTopLeftRadius) || 0, b.height / 2);
  // An outlined button has no colour of its own: the film's paper from the start.
  const clear = /^(transparent|rgba\(.*, 0\))$/.test(css.backgroundColor);
  return { x: b.left, y: b.top, w: b.width, h: b.height, round, color: clear ? FILM.mat : css.backgroundColor };
}

/**
 * Opens the film out of its button. A window with the button's own shape and colour grows to the edges of the screen;
 * the film inside is always as wide as the window, and already playing. The page behind goes dark meanwhile.
 */
function growFrom(root: HTMLElement, from: Shape, done: () => void) {
  const [shade, frame, video, skip] = [".cf-shade", ".cf-window", ".cf-video", ".cf-skip"].map((c) => root.querySelector<HTMLElement>(c));
  const [w, h] = [root.clientWidth, root.clientHeight];
  const whole = { duration: GROW, easing: CURVE, fill: "backwards" } as const;
  const plain = { duration: GROW, fill: "backwards" } as const;
  const edges = [from.y, w - from.x - from.w, h - from.y - from.h, from.x].map((v) => `${v}px`).join(" ");
  const middle = `translate(${from.x + (from.w - w) / 2}px, ${from.y + (from.h - h) / 2}px) scale(${from.w / w})`;
  const grow = frame?.animate([{ clipPath: `inset(${edges} round ${from.round}px)` }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], whole);
  const runs = [
    grow,
    frame?.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1 }], plain),
    frame?.animate([{ backgroundColor: from.color }, { backgroundColor: FILM.mat, offset: 0.4 }, { backgroundColor: FILM.mat }], plain),
    video?.animate([{ transform: middle }, { transform: "none" }], whole),
    video?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.08 }, { opacity: 1, offset: 0.4 }, { opacity: 1 }], plain),
    shade?.animate([{ opacity: 0 }, { opacity: 1 }], { ...plain, duration: GROW * 0.6 }),
    skip?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: GROW * 0.7, fill: "backwards" }),
  ];
  grow?.finished.then(done, () => {});
  return () => runs.forEach((run) => run?.cancel());
}

export type FilmProps = {
  /** The button that started it, when there is one: the film grows out of it. */
  from: HTMLElement | null;
  /** The film has ended or been skipped, and holds its frame until the card is up. */
  done: boolean;
  /** The card is up behind the film: fade into it. */
  leaving: boolean;
  /** The film has grown to the edges of the screen. */
  onOpen: () => void;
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
 * The co-op search film, full screen over the page: it grows out of the button that was pressed, and plays on its own
 * unless the visitor asks for reduced motion; then it waits on its poster for a press of play. Skip, Esc, the end of the film and a file that won't load all
 * land on the card.
 */
export function CoopFilm({ from, done, leaving, onOpen, onDone, onGone }: FilmProps) {
  const [cut] = useState(() => (window.matchMedia(TALL_CUT).matches ? FILM.tall : FILM.wide));
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [start] = useState(() => (still ? null : shapeOf(from)));
  const [open, setOpen] = useState(!start);
  const rootRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useLayoutEffect(() => {
    if (start && rootRef.current) return growFrom(rootRef.current, start, () => setOpen(true));
  }, [start]);
  useEffect(() => {
    if (open) onOpen();
  }, [open, onOpen]);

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
      data-grows={start ? "" : undefined}
      data-done={done || undefined}
      data-leaving={leaving || undefined}
    >
      <div className="cf-shade" aria-hidden />
      <p className="sr-only">
        A {FILM_SECONDS}-second video of my fall 2026 co-op search, with no sound. Every number in it is on the card that
        follows, which Skip opens straight away.
      </p>
      <div className="cf-window">
        {/* The film opens on an empty desk and its poster is the finished title: while the window grows there is only
            the desk, and the poster stands in after that if the film still isn't here. */}
        <video
          ref={videoRef}
          className="cf-video"
          width={cut.width}
          height={cut.height}
          poster={open ? cut.poster : undefined}
          autoPlay={!still}
          muted
          playsInline
          controls={open && !done}
          preload="auto"
          onEnded={(event) => onDone(badgeOnPage(event.currentTarget, cut))}
          onError={() => onDone(null)}
        >
          <source src={cut.src} type="video/mp4" />
          <track kind="captions" src={FILM.captions} srcLang="en" label="English" />
        </video>
      </div>
      <button ref={skipRef} type="button" className="cf-skip" onClick={() => onDone(null)}>
        Skip<span className="sr-only"> the video</span>
      </button>
    </div>
  );
}
