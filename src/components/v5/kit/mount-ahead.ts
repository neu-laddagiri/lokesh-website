"use client";

import { useEffect, useState, type RefObject } from "react";
import { settingUp } from "@/components/v4/desk/kit/frame-hold";
import { sinceScroll } from "@/components/v4/desk/kit/scrolling";
import { gliding } from "@/components/v4/shell/scroll-place";

/*
 * A scene takes a few hundred milliseconds to set up: a WebGL context, its shaders, the first uploads. Set up in the
 * middle of a scroll, that is a visible hitch (on a phone, a long one). So heavy set-up waits for a pause: no scrolling
 * for a moment, nothing just pressed (what a press starts would stand still half way) and the browser idle. Scenes can mount ahead of time in such a pause, once they are within a few
 * screens, and let go again when far away (sooner on phones, for GPU memory). One set-up at a time: the next waits
 * until the last one has drawn, so two never share a long task, and the one on screen has the machine to itself.
 */

const PAUSE_MS = 220;
const GAP_MS = 650;
/** From a press to what it starts, in ms: a set-up begun in between would hold it up. Rows that glide say so themselves. */
const ANSWER_MS = 200;
let nextSlot = 0;
let pressed = -1e9;
if (typeof window !== "undefined") {
  const press = () => {
    pressed = performance.now();
  };
  addEventListener("pointerdown", press, { capture: true, passive: true });
  addEventListener("keydown", press, { capture: true, passive: true });
}

/** Someone is scrolling, or has just pressed something. */
const busy = () => sinceScroll() < PAUSE_MS || performance.now() - pressed < ANSWER_MS || gliding();

type Idle = { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };

/**
 * Runs `cb` in the next pause: no scrolling for a moment, the browser idle, and no other set-up under way.
 * `latest`: run anyway after this many milliseconds of waiting. Returns a cancel function.
 */
export function whenPaused(cb: () => void, latest = 4000): () => void {
  const w = window as Window & Idle;
  const start = performance.now();
  let timer = 0;
  let idle = 0;
  let done = false;
  const attempt = () => {
    timer = 0;
    const now = performance.now();
    const overdue = now - start > latest;
    if (!overdue && (busy() || now < nextSlot || settingUp())) {
      timer = window.setTimeout(attempt, 120);
      return;
    }
    const go = () => {
      idle = 0;
      if (done) return;
      if (!overdue && busy()) {
        timer = window.setTimeout(attempt, 120);
        return;
      }
      done = true;
      nextSlot = performance.now() + GAP_MS;
      cb();
    };
    if (w.requestIdleCallback) idle = w.requestIdleCallback(go, { timeout: 600 });
    else timer = window.setTimeout(go, 16);
  };
  attempt();
  return () => {
    done = true;
    window.clearTimeout(timer);
    if (idle) w.cancelIdleCallback?.(idle);
  };
}

const PHONE = "(max-width: 760px)";

/** How long a phone's page has been loaded before the first scenes' files come down, in ms. */
const READING = 1500;

/**
 * On a phone the 3D waits for the first touch (usePhoneWake), and by then its files are late: on a first visit the
 * reader was at the section before its code, let alone its models. So once the page has loaded and the reader is at
 * its top, the files come down in a quiet moment; `fetchIt` imports the scene (whose module fetches its models).
 */
export function useFetchAhead(fetchIt: () => Promise<unknown>) {
  useEffect(() => {
    const link = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (!matchMedia(PHONE).matches || link?.saveData) return;
    let timer = 0;
    let cancel: (() => void) | null = null;
    // A file that doesn't come is asked for again when the scene mounts.
    const go = () => {
      cancel = whenPaused(() => void fetchIt().catch(() => {}), 60000);
    };
    const start = () => {
      timer = window.setTimeout(go, READING);
    };
    if (document.readyState === "complete") start();
    else addEventListener("load", start, { once: true });
    return () => {
      removeEventListener("load", start);
      window.clearTimeout(timer);
      cancel?.();
    };
  }, [fetchIt]);
}

/**
 * True once the element is within `ahead` screens and a pause has come (or within `near` screens, at once); false
 * again beyond `far` screens, also in a pause (letting go destroys a WebGL context, itself a long task on some GPUs:
 * 141 ms in a profile). Phones look less far ahead and let go sooner.
 */
export function useMountAhead(target: RefObject<Element | null>, opts: { near?: number; ahead?: number; far?: number } = {}) {
  const [on, setOn] = useState(false);
  const { near: nearOpt, ahead: aheadOpt, far: farOpt } = opts;
  useEffect(() => {
    const el = target.current;
    if (!el) return;
    const phone = matchMedia(PHONE).matches;
    const near = nearOpt ?? 0.5;
    const ahead = aheadOpt ?? (phone ? 1.5 : 2.5);
    const far = farOpt ?? (phone ? 2.5 : 6);
    let cancel: (() => void) | null = null;
    let cancelFar: (() => void) | null = null;
    const ioNear = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setOn(true);
      },
      { rootMargin: `${near * 100}% 0px` },
    );
    const ioAhead = new IntersectionObserver(
      ([e]) => {
        cancel?.();
        cancel = null;
        if (e.isIntersecting) cancel = whenPaused(() => setOn(true), 60000);
      },
      { rootMargin: `${ahead * 100}% 0px` },
    );
    const ioFar = new IntersectionObserver(
      ([e]) => {
        cancelFar?.();
        cancelFar = null;
        if (!e.isIntersecting) cancelFar = whenPaused(() => setOn(false), 60000);
      },
      { rootMargin: `${far * 100}% 0px` },
    );
    ioNear.observe(el);
    ioAhead.observe(el);
    ioFar.observe(el);
    return () => {
      ioNear.disconnect();
      ioAhead.disconnect();
      ioFar.disconnect();
      cancel?.();
      cancelFar?.();
    };
  }, [target, nearOpt, aheadOpt, farOpt]);
  return on;
}
