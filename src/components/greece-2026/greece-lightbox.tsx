"use client";

import Image from "next/image";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { useBackCloses } from "@/components/shell/back-closes";
import { holdPage, keepTab, lockScroll } from "@/components/shell/layer";
import { RollNumber } from "@/components/v5/kit/roll-number";
import type { ResolvedPhoto } from "@/lib/greece-2026";
import { fly, type Flight } from "./photo-flight";
import "./greece-lightbox.css";

export function ChevronIcon({ dir }: { dir: "left" | "right" }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={dir === "left" ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

/** Where the front card's photo lies on the screen, the picture it shows, and its shape (width over height). */
export type Spot = { box: DOMRect; src: string; ratio: number };

type Props = {
  photos: readonly ResolvedPhoto[];
  /** The photo at the front of the ring. */
  index: number;
  /** Opened from the keyboard: it is there at once. */
  keyed: boolean;
  spot: () => Spot | null;
  onStep: (delta: number) => void;
  /** The photo is back on its card. */
  onClose: () => void;
};

type Hand = { id: number; x: number; y: number; time: number; way: "" | "x" | "y" };

const OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Gives the photo's place the shape of the photo, and the card's picture until the large one has loaded. */
function dress(photo: HTMLElement, from: Spot | null) {
  photo.style.setProperty("--r", `${from?.ratio ?? 0.5629}`);
  photo.style.setProperty("--small", from ? `url(${JSON.stringify(from.src)})` : "none");
}

/** The photo that was up leaves to one side as a copy, while the next one comes in from the other. */
function sendOff(photo: HTMLElement, dir: number) {
  const copy = photo.cloneNode(true) as HTMLElement;
  const from = parseFloat(photo.style.translate) || 0;
  copy.setAttribute("aria-hidden", "true");
  photo.before(copy);
  photo.style.translate = "";
  const way = [{ translate: `${from}px`, opacity: 1 }, { translate: `${from - dir * 60}px`, opacity: 0 }];
  void copy.animate(way, { duration: 180, easing: OUT, fill: "forwards" }).finished.finally(() => copy.remove());
}

function fallBack(photo: HTMLElement) {
  const from = photo.style.translate;
  photo.style.translate = "";
  if (from) photo.animate([{ translate: from }, { translate: "0px" }], { duration: 260, easing: OUT });
}

/** The sheet has arrived: the photo itself is shown, and the sheet goes once that has been drawn. */
function land(layer: HTMLElement, flight: Flight) {
  layer.removeAttribute("data-flying");
  requestAnimationFrame(() => requestAnimationFrame(() => flight.remove()));
}

/**
 * The front photo, large. It comes off its card as a sheet that bends on the way, and goes back onto the card at the
 * front. It is drawn into the body: the ring sits in transformed and perspective boxes, which would hold it.
 */
export function GreeceLightbox({ photos, index, keyed, spot, onStep, onClose }: Props) {
  const layerRef = useRef<HTMLDivElement>(null);
  const airRef = useRef<HTMLDivElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);
  const flight = useRef<Flight | null>(null);
  const leaving = useRef(false);
  /** The side the next photo comes in from; 0 when it is simply there. */
  const side = useRef(0);
  const hand = useRef<Hand | null>(null);
  const current = photos[index];

  const open = useEffectEvent(() => {
    const layer = layerRef.current, photo = photoRef.current, air = airRef.current;
    if (!layer || !photo || !air) return;
    const from = spot();
    dress(photo, from);
    leaving.current = false;
    layer.focus({ preventScroll: true });
    if (from && !keyed && !calm()) {
      layer.toggleAttribute("data-flying", true);
      const f = fly(air, from.src, from.box, photo.getBoundingClientRect(), false);
      flight.current = f;
      void f.done.then(() => flight.current === f && !leaving.current && land(layer, f));
    }
    // The dark comes in from nothing: the browser has to have seen it at nothing first.
    void layer.offsetWidth;
    layer.toggleAttribute("data-on", true);
  });

  const close = (quick: boolean) => {
    const layer = layerRef.current, photo = photoRef.current, air = airRef.current;
    if (!layer || !photo || !air || leaving.current) return;
    leaving.current = true;
    layer.removeAttribute("data-on");
    // Still on its way here: it turns round where it is.
    if (flight.current && layer.hasAttribute("data-flying")) {
      flight.current.turnRound();
      void flight.current.done.then(onClose);
      return;
    }
    const to = quick || calm() ? null : spot();
    if (!to) {
      window.setTimeout(onClose, quick ? 0 : 140);
      return;
    }
    const f = fly(air, to.src, to.box, photo.getBoundingClientRect(), true);
    layer.toggleAttribute("data-flying", true);
    flight.current = f;
    void f.done.then(onClose);
  };

  useBackCloses(true, () => close(false));

  const step = (dir: 1 | -1, quick: boolean) => {
    const layer = layerRef.current, photo = photoRef.current;
    if (!layer || !photo || leaving.current || photos.length < 2) return;
    if (layer.hasAttribute("data-flying")) {
      layer.removeAttribute("data-flying");
      flight.current?.remove();
    }
    side.current = quick || calm() ? 0 : dir;
    if (side.current) sendOff(photo, dir);
    photo.style.translate = "";
    onStep(dir);
  };

  const arrive = useEffectEvent(() => {
    const photo = photoRef.current;
    if (!photo) return;
    dress(photo, spot());
    if (side.current) photo.animate([{ translate: `${side.current * 60}px`, opacity: 0 }, { translate: "0px", opacity: 1 }], { duration: 260, easing: OUT });
    side.current = 0;
  });

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === "Escape") close(true);
    if (event.key === "ArrowRight") step(1, true);
    if (event.key === "ArrowLeft") step(-1, true);
  });

  useLayoutEffect(() => {
    open();
    const unlock = lockScroll();
    const letGo = layerRef.current && holdPage(layerRef.current);
    return () => {
      flight.current?.remove();
      flight.current = null;
      letGo?.();
      unlock();
    };
  }, []);
  useLayoutEffect(() => arrive(), [index]);
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  /* A finger takes the photo along: to the side for the next one, down to put it back. */
  const onPointerDown = (event: PointerEvent) => {
    const zoomed = (window.visualViewport?.scale ?? 1) > 1.01;
    if (event.pointerType !== "touch" || !event.isPrimary || zoomed || leaving.current) return;
    hand.current = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, way: "" };
  };
  const onPointerMove = (event: PointerEvent) => {
    const h = hand.current, photo = photoRef.current;
    if (!h || h.id !== event.pointerId || !photo || layerRef.current?.hasAttribute("data-flying")) return;
    const dx = event.clientX - h.x, dy = event.clientY - h.y;
    if (!h.way) {
      if (Math.hypot(dx, dy) < 8) return;
      h.way = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      h.time = event.timeStamp;
    }
    photo.style.translate = h.way === "x" ? `${photos.length > 1 ? dx : dx * 0.3}px` : `0px ${dy > 0 ? dy : dy * 0.2}px`;
  };
  const onPointerUp = (event: PointerEvent) => {
    const h = hand.current, photo = photoRef.current;
    hand.current = null;
    if (!h?.way || h.id !== event.pointerId || !photo) return;
    const d = h.way === "x" ? event.clientX - h.x : event.clientY - h.y;
    const fast = Math.abs(d) / Math.max(16, event.timeStamp - h.time) > 0.45;
    const far = event.type !== "pointercancel" && Math.abs(d) > (fast ? 24 : h.way === "x" ? 72 : 110);
    if (far && h.way === "x" && photos.length > 1) step(d < 0 ? 1 : -1, false);
    else if (far && h.way === "y" && d > 0) close(false);
    else fallBack(photo);
  };

  return createPortal(
    <div
      ref={layerRef}
      tabIndex={-1}
      className="gv"
      role="dialog"
      aria-modal="true"
      aria-label={current.caption}
      onClick={() => close(false)}
      onKeyDown={(event) => keepTab(event, layerRef.current)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div className="gv-stage">
        <div ref={photoRef} className="gv-photo" onClick={(event) => event.stopPropagation()}>
          <Image
            key={current.slug}
            src={current.src}
            alt={current.alt}
            fill
            sizes="(max-width: 640px) 94vw, 50vh"
            loading="eager"
            draggable={false}
            onLoad={(event) => {
              const { naturalWidth: w, naturalHeight: h, parentElement } = event.currentTarget;
              if (w && h) parentElement?.style.setProperty("--r", `${w / h}`);
            }}
          />
        </div>
      </div>
      <div className="gv-words" onClick={(event) => event.stopPropagation()}>
        <p>{current.caption}</p>
        <p className="gv-count pnum">
          <RollNumber value={`${index + 1}`} /> of {photos.length}
        </p>
      </div>
      <div ref={airRef} className="gv-air" aria-hidden="true" />
      <button type="button" className="gv-btn gv-btn--close" aria-label="Close" onClick={(event) => { event.stopPropagation(); close(event.detail === 0); }}>
        <CloseIcon />
      </button>
      {photos.length > 1 ? (
        <>
          <button type="button" className="gv-btn gv-btn--back" aria-label="Previous photo" onClick={(event) => { event.stopPropagation(); step(-1, event.detail === 0); }}>
            <ChevronIcon dir="left" />
          </button>
          <button type="button" className="gv-btn gv-btn--on" aria-label="Next photo" onClick={(event) => { event.stopPropagation(); step(1, event.detail === 0); }}>
            <ChevronIcon dir="right" />
          </button>
        </>
      ) : null}
    </div>,
    document.body,
  );
}
