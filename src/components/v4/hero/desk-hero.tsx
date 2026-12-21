"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { DESK_BY_ID, DESK_OBJECTS, type DeskObjectId } from "../desk/objects-data";
import type { DeskApi, DeskLayout, Slot } from "../desk/desk-scene";
import { useDarkTheme, useDeskFonts, useReducedMotion, useWebGL } from "../desk/kit/hooks";
import { PROFILE_LINKS } from "@/lib/profile-links";
import { CoopPlayButton } from "@/components/coop/coop-play-button";
import { useWidthWave } from "../shell/width-wave";
import { fig, sectionLabel } from "../chapters/order";

const DeskScene = dynamic(() => import("../desk/desk-scene"), { ssr: false });

/** Resting places on the desk, in centimetres inside the desk region. */
const SLOTS: Record<DeskObjectId, { x: number; y: number; w: number; h: number }> = {
  pass: { x: 0, y: 0, w: 21, h: 8.2 },
  ball: { x: 22.7, y: 0.75, w: 6.7, h: 6.7 },
  phone: { x: 0, y: 9.9, w: 7.15, h: 14.7 },
  cards: { x: 8.85, y: 9.9, w: 9.4, h: 12.2 },
  badge: { x: 19.95, y: 10.35, w: 5.4, h: 8.6 },
  pencil: { x: 28.5, y: 9.9, w: 0.75, h: 17.6 },
  index: { x: 0, y: 26.3, w: 12.7, h: 8.4 },
  deck: { x: 14.4, y: 26.1, w: 8.9, h: 8.8 },
  ruler: { x: 0, y: 36.8, w: 30, h: 2.6 },
  whistle: { x: 19.7, y: 20.6, w: 8.1, h: 3.5 },
};
/** Width of the desk region in centimetres (the ruler sets it). */
const REGION_W = 30;

const NAME = ["Lokesh", "Addagiri"] as const;

/** True once the browser is idle after load, so the 3D never competes with first paint. */
function useIdle() {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    // Fetch the scene code right away; mount it a moment later.
    void import("../desk/desk-scene");
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => setIdle(true), { timeout: 900 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(() => setIdle(true), 250);
    return () => window.clearTimeout(t);
  }, []);
  return idle;
}

export function DeskHero() {
  const stage = useRef<HTMLElement>(null);
  const region = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLHeadingElement>(null);
  const api = useRef<DeskApi | null>(null);
  // True while a desk link has keyboard focus, so the tip says how to open it from the keyboard.
  const [keyed, setKeyed] = useState(false);
  const [tip, setTip] = useState<{ id: DeskObjectId; x: number; y: number } | null>(null);
  const [tidy, setTidy] = useState(true);
  const reduced = useReducedMotion();
  const dark = useDarkTheme();
  const webgl = useWebGL();
  // Printing on objects waits for the real fonts.
  const fonts = useDeskFonts(stage);
  const idle = useIdle();

  const readLayout = useCallback((): DeskLayout | null => {
    const st = stage.current;
    const rg = region.current;
    if (!st || !rg) return null;
    const sr = st.getBoundingClientRect();
    const rr = rg.getBoundingClientRect();
    const scale = rr.width / REGION_W;
    const slots: DeskLayout["slots"] = {};
    for (const [id, s] of Object.entries(SLOTS) as [DeskObjectId, (typeof SLOTS)[DeskObjectId]][]) {
      const slot: Slot = {
        cx: rr.left - sr.left + (s.x + s.w / 2) * scale,
        cy: rr.top - sr.top + (s.y + s.h / 2) * scale,
        w: s.w * scale,
        h: s.h * scale,
      };
      slots[id] = slot;
    }
    return { scale, width: sr.width, height: sr.height, slots };
  }, []);

  // The name opens up near the pointer, without moving layout.
  useWidthWave(nameRef, { enabled: !reduced });

  // Pointer position for the night lamp and the name's lit letters.
  useEffect(() => {
    const st = stage.current;
    if (!st) return;
    let raf = 0;
    let mx = -9999;
    let my = -9999;
    const paint = () => {
      raf = 0;
      const sr = st.getBoundingClientRect();
      st.style.setProperty("--mx", `${mx - sr.left}px`);
      st.style.setProperty("--my", `${my - sr.top}px`);
      st.style.setProperty("--vx", `${mx}px`);
      st.style.setProperty("--vy", `${my}px`);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mx = e.clientX;
      my = e.clientY;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const leave = () => {
      mx = my = -9999;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    st.addEventListener("pointermove", move);
    st.addEventListener("pointerleave", leave);
    return () => {
      st.removeEventListener("pointermove", move);
      st.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(raf);
    };
  }, []);

  const onHover = useCallback((id: DeskObjectId | null, x: number, y: number) => {
    setTip((prev) => {
      if (!id) return prev ? null : prev;
      if (prev && prev.id === id && Math.abs(prev.x - x) < 0.5 && Math.abs(prev.y - y) < 0.5) return prev;
      return { id, x, y };
    });
  }, []);

  const onOpen = useCallback((id: DeskObjectId) => {
    const href = DESK_BY_ID[id].href;
    if (href) window.location.assign(href);
  }, []);

  const tipObj = tip ? DESK_BY_ID[tip.id] : null;
  let letterIndex = 0;

  return (
    <section ref={stage} className="dk-stage" aria-labelledby="dk-name" data-section={sectionLabel("hero")}>
      <div className="dk-mat" aria-hidden="true" />
      <div className="dk-copy">
        {/* The Verisk intro, kept as a button to play (his call, 2026-12-20). */}
        <div className="dk-play">
          <CoopPlayButton />
        </div>
        <p className="dk-kicker">
          <span className="dk-dot" /> Northeastern University / Boston
        </p>
        <h1 id="dk-name" ref={nameRef} className="dk-name">
          {NAME.map((word) => (
            <span key={word} className="dk-line wv-line">
              <span className="dk-word">
                {Array.from(word).map((ch) => {
                  const i = letterIndex++;
                  return (
                    <span key={i} className="dk-letter wv-letter" style={{ "--i": i } as React.CSSProperties} aria-hidden="true">
                      <span className="wv-ghost">{ch}</span>
                      <span className="wv-glyph">{ch}</span>
                    </span>
                  );
                })}
              </span>
              <span className="sr-only">{word}</span>
            </span>
          ))}
        </h1>
        <p className="dk-lede">
          Data science and business at Northeastern. In January 2027 I start a Technology Services Group co-op at
          Verisk. After that, I&apos;m looking for a summer 2027 internship in data, analytics, or
          operations.
        </p>
        <div className="dk-actions">
          <a className="dk-btn dk-btn--primary" href="mailto:addagiri.l@northeastern.edu">
            <span>Email me</span>
            <span aria-hidden="true">↗</span>
          </a>
          <a className="dk-btn" href={PROFILE_LINKS.resume}>
            Resume
          </a>
          {webgl && (
            <button
              type="button"
              className="dk-btn dk-btn--ghost dk-toggle"
              data-tidy={tidy}
              aria-label={tidy ? "Make a mess of the desk" : "Tidy the desk"}
              onClick={() => (tidy ? api.current?.mess() : api.current?.tidy())}
            >
              {/* Both labels share one grid cell, so the button never changes width. */}
              <span className="dk-toggle__label" aria-hidden="true">
                <span className="dk-btn__icon">✶</span> Make a mess
              </span>
              <span className="dk-toggle__label" aria-hidden="true">
                <span className="dk-btn__icon">▦</span> Tidy up
              </span>
            </button>
          )}
        </div>
      </div>

      <div ref={region} className="dk-region" aria-hidden="true">
        {(Object.keys(SLOTS) as DeskObjectId[]).map((id) => {
          const s = SLOTS[id];
          return (
            <span
              key={id}
              className="dk-slot"
              data-id={id}
              style={{
                left: `calc(${s.x} * var(--cm))`,
                top: `calc(${s.y} * var(--cm))`,
                width: `calc(${s.w} * var(--cm))`,
                height: `calc(${s.h} * var(--cm))`,
              }}
            />
          );
        })}
        {webgl === false && (
          // eslint-disable-next-line @next/next/no-img-element -- a fallback still, fetched only when WebGL is missing
          <img
            className="dk-still"
            src={dark ? "/v4/desk-still-dark.webp" : "/v4/desk-still-light.webp"}
            alt=""
            width={1288}
            height={1644}
            decoding="async"
          />
        )}
      </div>

      {/* The keyboard path to the desk: a link per object that opens something. Focus lifts the
          object and opens its tip, as a hover does; the link shows as a pill while focused. */}
      <ul className="dk-keys" aria-label="On the desk">
        {DESK_OBJECTS.filter((o) => o.href).map((o) => (
          <li key={o.id}>
            <a
              className="dk-key"
              href={o.href ?? undefined}
              onFocus={() => {
                setKeyed(true);
                api.current?.focus(o.id);
              }}
              onBlur={() => {
                setKeyed(false);
                api.current?.focus(null);
              }}
            >
              {o.label}
              <span className="sr-only">: {o.note}</span>
            </a>
          </li>
        ))}
      </ul>

      <p className="dk-fig" aria-hidden="true">
        {fig("hero")} / The desk, to scale{webgl === false ? "" : " / Drag anything"}
      </p>

      {webgl && fonts && idle && (
        <div className="dk-canvas-wrap">
          <DeskScene
            stage={stage}
            readLayout={readLayout}
            fonts={fonts}
            dark={dark}
            intro={!reduced}
            apiRef={api}
            onHover={onHover}
            onOpen={onOpen}
            onTidyChange={setTidy}
          />
        </div>
      )}

      {tip && tipObj && (
        <div className="dk-tip" style={{ left: tip.x, top: tip.y }} role="status">
          <span className="dk-tip__kicker">{tipObj.label}</span>
          <span className="dk-tip__note">{tipObj.note}</span>
          <span className="dk-tip__hint">
            {keyed ? "Press Enter to open" : tipObj.href ? "Click to open, or drag it" : "Just a prop. Drag it"}
          </span>
        </div>
      )}
    </section>
  );
}
