"use client";

import { useEffect, useEffectEvent, useState, type RefObject } from "react";
import { scrollWas } from "@/components/v4/shell/scroll-place";

/*
 * Scroll animations play once. A pinned section has a track: the scroll it takes to play. What has played stays played,
 * so on the way back up that scroll has nothing left to do, and the section would sit still under the wheel for
 * screens on end. So when the page rests, the track gives the used scroll back: it gets shorter above the reader, who
 * stays exactly where they are. Scrolling up then leaves the section at once, as it stands; scrolling down takes it
 * on from there. The track's height reads --told (0 to 1), how much of it has been given back.
 * A section the reader is wholly past gives everything back, even one whose scene came too late to play: from below
 * there is nothing left to see but how it ends. Scroll stories do the same with their steps (`giveWith`).
 */

type Track = {
  el: HTMLElement;
  stage: HTMLElement;
  /** Scroll before the part that plays once (it goes both ways), then that part, in the same units. */
  lead: number;
  tail: number;
  /** Where the stage is pinned, in px from the top of the screen. */
  pin: number;
  /** The furthest the reader has got, and how much of that the track has given back: 0 to 1. */
  far: number;
  told: number;
  /** The reader is past it: it stands finished. */
  finish: () => void;
};

const tracks = new Set<Track>();

/**
 * Anything else that gives scroll back while the page rests (a story's steps). It looks first and changes nothing; what
 * it returns, if there is something to give, makes the change and says how many px went above the reader, whole ones.
 */
export type Giver = () => (() => number) | null;
const givers = new Set<Giver>();

/** How long the page has to be still, in ms, and the least a track gives back at a time, in px. */
const REST = 160;
const LEAST = 24;
/** Then for this long more, in ms, and at least this many frames (see `stillThere`). */
const SURE = { ms: 80, frames: 2 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** The track as it is laid out now: `unit` px of scroll to one of its units. */
function measure(t: Track) {
  const r = t.el.getBoundingClientRect();
  const stage = t.stage.offsetHeight;
  const units = t.lead + t.tail * (1 - t.told);
  const unit = units > 1e-4 ? Math.max(0, r.height - stage) / units : 0;
  return { top: r.top, bottom: r.bottom, stage, unit, whole: unit * t.tail };
}

let timer = 0;
let sure = 0;
/** Fingers on the screen, and how many sections on the page have asked to know. */
let fingers = 0;
let feeling = 0;
/** Scroll given back above the reader, in px, for the page's progress line (`pagePlace`); and where the page was then. */
let given = 0;
let lastY = 0;

function waitForRest() {
  noRest();
  timer = window.setTimeout(stillThere, REST);
}

function noRest() {
  window.clearTimeout(timer);
  cancelAnimationFrame(sure);
}

/**
 * On a busy page the wait can be over before the first frame of a glide that a button or a link has just started, and
 * giving scroll back then would stop it where it is. So the page also has to stay put for a few frames.
 */
function stillThere() {
  const y = scrollY;
  const since = performance.now();
  let frames = 0;
  const look = () => {
    // It moves after all: its scroll starts the wait again.
    if (scrollY !== y) return;
    if (++frames >= SURE.frames && performance.now() - since >= SURE.ms) giveBack();
    else sure = requestAnimationFrame(look);
  };
  sure = requestAnimationFrame(look);
}

const TOUCHES = ["touchstart", "touchend", "touchcancel"] as const;

function onTouch(e: TouchEvent) {
  fingers = e.touches.length;
  if (hasTracks()) waitForRest();
}

/** Counts fingers from now on: a section whose scene comes late may start under one that is already down. */
function feel() {
  if (feeling++ === 0) for (const e of TOUCHES) addEventListener(e, onTouch, { passive: true });
  return () => {
    if (--feeling > 0) return;
    for (const e of TOUCHES) removeEventListener(e, onTouch);
    fingers = 0;
  };
}

/** What a track has to give now. */
function cutOf(t: Track): ReturnType<Giver> {
  if (t.told >= 1) return null;
  const m = measure(t);
  if (m.whole < 1) return null;
  if (m.bottom <= 0) t.finish();
  const all = t.far > 0.998;
  // Whole pixels, so nothing on screen moves by a part of one.
  const cut = all ? m.whole * (1 - t.told) : Math.floor(m.whole * (t.far - t.told));
  if (cut < (all ? 0.5 : LEAST)) return null;
  // How far into the part that plays once the reader is; someone above it stays put.
  const into = t.pin - m.top - m.unit * t.lead;
  return () => {
    t.told = all ? 1 : t.told + cut / m.whole;
    t.el.style.setProperty("--told", String(t.told));
    return Math.min(Math.max(0, into), cut);
  };
}

function nextGift(): ReturnType<Giver> {
  for (const t of tracks) {
    const give = cutOf(t);
    if (give) return give;
  }
  for (const look of givers) {
    const give = look();
    if (give) return give;
  }
  return null;
}

/**
 * The page rests: what has played gives its scroll back, one section a frame. After a jump down the page several have
 * something to give, and all at once the ones in between would move by less than the scroll does: out of sight, but the
 * browser's layout-shift score counts it.
 */
function giveBack() {
  // Not under a finger; lifting it starts the wait again. Nor under a menu or a photo: the next scroll does.
  if (fingers > 0 || document.documentElement.hasAttribute("data-covered")) return;
  const give = nextGift();
  if (!give) return;
  const y = scrollY;
  // The browser's own scroll anchoring would make the same correction a second time.
  const root = document.documentElement;
  root.style.overflowAnchor = "none";
  const back = give();
  if (back > 0) {
    scrollWas(y - back);
    given += back;
    lastY = scrollY;
  }
  const at = scrollY;
  requestAnimationFrame(() => {
    root.style.overflowAnchor = "";
    // Someone who scrolls on in the meantime is left alone until they rest again.
    requestAnimationFrame(() => scrollY === at && giveBack());
  });
}

function watch<T>(all: Set<T>, one: T) {
  const first = !hasTracks();
  all.add(one);
  if (first) {
    addEventListener("scroll", waitForRest, { passive: true });
    document.documentElement.toggleAttribute("data-tracks", true);
  }
  return () => {
    all.delete(one);
    if (hasTracks()) return;
    given = lastY = 0;
    noRest();
    removeEventListener("scroll", waitForRest);
    document.documentElement.toggleAttribute("data-tracks", false);
  };
}

/** True while a page has sections whose tracks give scroll back. */
export const hasTracks = () => tracks.size + givers.size > 0;

/** Gives scroll back with the tracks, whenever the page rests. */
export function giveWith(look: Giver) {
  const unwatch = watch(givers, look);
  const lift = feel();
  waitForRest();
  return () => {
    lift();
    unwatch();
  };
}

/**
 * Where the reader is on the page, in px of scroll, and how much there is in all, with the scroll given back above them
 * counted in: the header's progress line would jump back otherwise. On the way up that part runs out as the page does,
 * so the top of the page is still its start. Call it once a frame.
 */
export function pagePlace() {
  const y = scrollY;
  if (y < lastY) given *= y / lastY;
  lastY = y;
  return { y: y + given, all: document.documentElement.scrollHeight - innerHeight + given };
}

/* ---------- going back to a page ---------- */

/*
 * The browser puts a page someone goes back to at the scroll it was left at, and that was measured with the tracks as
 * they stood. So going back (not a fresh visit) finds them, and what they had played, as they were.
 */
const kept = new Map<string, { far: number; told: number }>();
let wentBack = -Infinity;
if (typeof window !== "undefined") {
  addEventListener("popstate", () => {
    wentBack = performance.now();
  });
}

const isBack = () => typeof window !== "undefined" && performance.now() - wentBack < 5000;

function recall(id: string) {
  return (isBack() && kept.get(`${location.pathname} ${id}`)) || { far: 0, told: 0 };
}

/** A story as it was left: how far it was told, in steps, how many of them had turned compact, and whether it had folded. */
export type StoryPlace = { far: number; told: number; over: boolean };
const keptStories = new Map<string, StoryPlace>();

export function recallStory(id: string): StoryPlace {
  return (isBack() && keptStories.get(`${location.pathname} ${id}`)) || { far: 0, told: 0, over: false };
}

export const keepStory = (path: string, id: string, place: StoryPlace) => void keptStories.set(`${path} ${id}`, place);

export type PlayOnce = {
  /** How much of the track has been given back when the section mounts: put it on the track as --told. */
  told: number;
  /** Units of scroll into the track, counted from its start as if nothing had been given back (for the part before). */
  units(): number;
  /** The page scroll at which the track is that many units in (within the part before). */
  scrollAt(units: number): number;
  /** Goes to a point by itself (a button): ahead of the reader it counts as played, behind it shows until they scroll on. */
  show(p: number): void;
};

/**
 * Plays a pinned section once as the reader scrolls through its track. `onPlace` gets the furthest point reached, 0 to
 * 1, and never less than before (unless a button asks for less, see `show`).
 */
export function usePlayOnce(
  id: string,
  track: RefObject<HTMLElement | null>,
  stage: RefObject<HTMLElement | null>,
  onPlace: (p: number) => void,
  {
    on = true,
    wait = false,
    lead = 0,
    tail = 1,
    glide = 0,
  }: {
    /** False while there is no scroll to play (reduced motion, no WebGL). */
    on?: boolean;
    /** True until the scene is there to play: until then nothing counts as played, and no scroll is given back. */
    wait?: boolean;
    lead?: number;
    tail?: number;
    /** For a scene that draws exactly what it is told: jumps ease in at this rate per second. */
    glide?: number;
  } = {},
): PlayOnce {
  const [start] = useState(() => recall(id));
  const [run] = useState(() => createRun(start));
  const place = useEffectEvent(onPlace);

  useEffect(() => (on ? feel() : undefined), [on]);
  useEffect(() => run.listen((p) => place(p)), [run]);
  useEffect(() => {
    if (!on || !track.current || !stage.current) return;
    const section = { id, el: track.current, stage: stage.current, lead, tail, glide, place: (p: number) => place(p) };
    // A section someone comes back to has played already: it stands finished, whatever its scene is doing.
    return wait && start.far === 0 ? run.hold(section) : run.attach(section);
  }, [run, start, on, wait, id, track, stage, lead, tail, glide]);

  const [api] = useState<PlayOnce>(() => ({ told: start.told, units: run.units, scrollAt: run.scrollAt, show: run.show }));
  return api;
}

type Attach = { id: string; el: HTMLElement; stage: HTMLElement; lead: number; tail: number; glide: number; place: (p: number) => void };

function createRun(start: { far: number; told: number }) {
  let t: Track | null = null;
  let far = start.far;
  let told = start.told;
  let owner: Attach | null = null;
  /** Who hears of a place while the track waits for its scene: a button works before the 3D is there. */
  let idle: ((p: number) => void) | null = null;
  /** A place a button asked for, behind the reader. */
  let picked: number | null = null;
  let shown = -1;
  let raf = 0;
  let gliding = 0;
  let last = 0;

  const say = (p: number) => {
    if (Math.abs(p - shown) < 1e-5) return;
    shown = p;
    (owner?.place ?? idle)?.(p);
  };

  const step = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const d = (picked ?? far) - shown;
    if (Math.abs(d) < 6e-4 || !owner) {
      gliding = 0;
      if (owner) say(picked ?? far);
      return;
    }
    say(shown + d * (1 - Math.exp(-dt * owner.glide)));
    gliding = requestAnimationFrame(step);
  };

  const settle = () => {
    if (gliding) return;
    const goal = picked ?? far;
    if (owner?.glide && shown >= 0 && Math.abs(goal - shown) > 0.02) {
      last = performance.now();
      gliding = requestAnimationFrame(step);
    } else say(goal);
  };

  const read = () => {
    raf = 0;
    if (!t) return;
    if (t.told < 1) {
      const m = measure(t);
      const here = m.whole > 1 ? clamp01(1 - (m.bottom - t.pin - m.stage) / m.whole) : 0;
      // Only what is on screen plays. Past the section already (a link further down, or its scene came late), it is
      // left to play when the reader comes back up to it.
      if (here > far + 1e-5 && m.bottom > t.pin && m.top < innerHeight) {
        far = here;
        t.far = here;
        picked = null;
      }
    }
    settle();
  };

  const queue = () => {
    if (!raf) raf = requestAnimationFrame(read);
  };

  return {
    listen(fn: (p: number) => void) {
      idle = fn;
      return () => {
        idle = null;
      };
    },
    /** Until its scene is there the section plays nothing; once the reader is past it, its scroll goes all the same. */
    hold(a: Attach) {
      const me: Track = { el: a.el, stage: a.stage, lead: a.lead, tail: a.tail, pin: parseFloat(getComputedStyle(a.stage).top) || 0, far, told, finish: () => void (far = me.far = 1) };
      const unwatch = watch(tracks, me);
      const key = `${location.pathname} ${a.id}`;
      return () => {
        unwatch();
        told = me.told;
        if (told > 0) kept.set(key, { far, told });
      };
    },
    attach(a: Attach) {
      owner = a;
      shown = -1;
      const finish = () => {
        if (far >= 1) return;
        far = me.far = 1;
        picked = null;
        settle();
      };
      const me: Track = { el: a.el, stage: a.stage, lead: a.lead, tail: a.tail, pin: 0, far, told, finish };
      t = me;
      const pin = () => {
        me.pin = parseFloat(getComputedStyle(a.stage).top) || 0;
      };
      const onResize = () => {
        pin();
        queue();
      };
      pin();
      const unwatch = watch(tracks, me);
      const key = `${location.pathname} ${a.id}`;
      read();
      // A scene that came late can find the reader well into its section: that scroll is used too.
      if (far > told) waitForRest();
      addEventListener("scroll", queue, { passive: true });
      addEventListener("resize", onResize);
      return () => {
        unwatch();
        removeEventListener("scroll", queue);
        removeEventListener("resize", onResize);
        cancelAnimationFrame(raf);
        cancelAnimationFrame(gliding);
        raf = gliding = 0;
        told = me.told;
        kept.set(key, { far, told });
        t = null;
        owner = null;
      };
    },
    units() {
      if (!t) return 0;
      const m = measure(t);
      if (m.unit <= 0) return t.lead + t.tail * t.told;
      const at = (t.pin - m.top) / m.unit;
      return Math.max(0, at > t.lead ? at + t.tail * t.told : at);
    },
    scrollAt(units: number) {
      if (!t) return scrollY;
      const m = measure(t);
      return scrollY + m.top - t.pin + units * m.unit;
    },
    show(p: number) {
      const to = clamp01(p);
      if (to >= far) {
        far = to;
        if (t) t.far = to;
        picked = null;
        waitForRest();
      } else picked = to;
      settle();
    },
  };
}
