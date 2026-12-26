"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { preload } from "react-dom";
import { useMounted } from "@/lib/use-mounted";
import { useAfterIdle, useDarkTheme, useDeskFonts, useMedia, useReducedMotion, useWebGL, writeStyle } from "../../desk/kit/hooks";
import { guarded } from "../../desk/kit/scene-guard";
import { LEGS, pencilAt, progressAfterLeg } from "./field-geo";
import * as D from "./field-data";
import type { CourtApi, FieldLayout, TripState } from "./field-scene";
import type { KitText, CourtText } from "./field-objects";
import type { MapText } from "./field-paint";
import { CanvasStill, PHONE, usePhoneWake, type StillSources } from "../../desk/kit/canvas-still";
import { useMountAhead, whenPaused } from "@/components/v5/kit/mount-ahead";
import { giveWith, keepStory, recallStory, usePlayOnce } from "@/components/v5/kit/play-once";
import { FlightBoard } from "@/components/greece-2026/board/flight-board";
import "./field.css";
import { CHAPTERS, fig, sectionLabel } from "../order";
import { Arrow } from "@/components/v4/shell/arrow";

const FieldScene = guarded(dynamic(() => import("./field-scene"), { ssr: false }));
/** The trip's map as a flat print, fetched only when WebGL is missing. */
const FieldStill = guarded(dynamic(() => import("./field-still"), { ssr: false }));

/* ---------- desks: where each object rests, in centimetres inside its region ---------- */

type Box = { x: number; y: number; w: number; h: number };
type Desk = { w: number; h: number; slots: Record<string, Box> };

const KIT: Desk = {
  w: 20.8,
  h: 18.4,
  slots: {
    notebook: { x: 0, y: 1.4, w: 9, h: 13 },
    red: { x: 10.1, y: 2.9, w: 8, h: 11 },
    yellow: { x: 12.8, y: 0.7, w: 8, h: 11 },
    whistle: { x: 11.0, y: 14.9, w: 8.1, h: 3.5 },
  },
};
const COURT: Desk = {
  w: 35.6,
  h: 33,
  slots: {
    clipboard: { x: 12.6, y: 0.5, w: 23, h: 32 },
    ball: { x: 2.4, y: 20.6, w: 6.7, h: 6.7 },
  },
};
const TRIP: Desk = {
  w: 44,
  h: 29.4,
  slots: { map: { x: 0, y: 0, w: 44, h: 26 } },
};

/**
 * The trip desk at its opening state (no flight drawn, the pencil at rest), captured from the live
 * scene at 48 x 33.4 cm (the region and 2 cm of margin): phones show it on /greece-2026 until the
 * live desk has drawn.
 */
const TRIP_STILL: StillSources = {
  light: "/v4/trip-still-light.webp",
  dark: "/v4/trip-still-dark.webp",
  lightSmall: "/v4/trip-still-phone-light.webp",
  darkSmall: "/v4/trip-still-phone-dark.webp",
  smallUpTo: 760,
};

/* ---------- the scroll: three desks on one pinned track ---------- */

/**
 * Lengths in screen heights: look at the kit, slide to the court, look, slide to the trip, draw, hold. On the home
 * page the trip is the small Greece desk of the hobbies: its flights draw quickly; /greece-2026 has the full trip.
 */
const SEG = { kit: 0.45, pan1: 0.75, court: 0.5, pan2: 0.75, draw: 1.1, hold: 0.3 } as const;
const DRAW_AT = SEG.kit + SEG.pan1 + SEG.court + SEG.pan2;
/** Where each desk's step button lands, in screens. */
const PANEL_AT = [0, SEG.kit + SEG.pan1 + SEG.court * 0.3, DRAW_AT] as const;

const easePan = (t: number) => t * t * (3 - 2 * t);

/** Which desk is in front after `s` screens: 0, 1 or 2, and in between while the track slides. */
function deskAt(s: number) {
  let t = s;
  if (t < SEG.kit) return 0;
  t -= SEG.kit;
  if (t < SEG.pan1) return easePan(t / SEG.pan1);
  t -= SEG.pan1;
  if (t < SEG.court) return 1;
  t -= SEG.court;
  if (t < SEG.pan2) return 1 + easePan(t / SEG.pan2);
  return 2;
}

/** Slides `at` to a desk by itself, a little longer for two desks than for one. */
function slideDesks(at: { current: number }, to: number, draw: () => void) {
  const from = at.current;
  const long = 450 + 250 * Math.abs(to - from);
  const start = performance.now();
  let raf = 0;
  const step = (now: number) => {
    const k = Math.min(1, Math.max(0, now - start) / long);
    at.current = from + (to - from) * easePan(k);
    draw();
    if (k < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}

/**
 * How a variant spends its scroll, in screens: `slide` goes from desk to desk, both ways until the reader is past them; `once` is the trip, whose
 * flights are drawn once and stay drawn (a breath at rest, the ten flights, a short hold).
 */
type Plan = { slide: number; breath: number; draw: number; hold: number };

const HOME_PLAN: Plan = { slide: DRAW_AT, breath: 0, draw: SEG.draw, hold: SEG.hold };
/** The trip alone: it opens /greece-2026. */
const TRIP_PLAN: Plan = { slide: 0, breath: 0.15, draw: 1.8, hold: 0.3 };

const onceOf = (p: Plan) => p.breath + p.draw + p.hold;
/** The trip's own scroll, 0 to 1, to how much of the plan is drawn, and back. */
const drawnAt = (p: Plan, at: number) => Math.min(1, Math.max(0, (at * onceOf(p) - p.breath) / p.draw));
const placeOf = (p: Plan, drawn: number) => (p.breath + drawn * p.draw) / onceOf(p);

/** The scene spends its first and last 5% picking the pencil up and putting it down. */
const PICK = 0.05;
const DOWN = 0.95;
const planOf = (draw: number) => Math.min(1, Math.max(0, (draw - PICK) / (DOWN - PICK)));
const drawFor = (plan: number) => PICK + plan * (DOWN - PICK);

/** Flights finished at a draw position, and the one in hand. */
function flightAt(draw: number) {
  if (draw <= 0.001) return { done: 0, current: 0 };
  if (draw >= DOWN) return { done: LEGS.length, current: LEGS.length };
  const st = pencilAt(planOf(draw));
  return { done: st.done, current: st.current + 1 };
}

function createBus() {
  const subs = new Set<() => void>();
  return {
    on(cb: () => void) {
      subs.add(cb);
      return () => {
        subs.delete(cb);
      };
    },
    emit() {
      subs.forEach((cb) => cb());
    },
  };
}

/** Read a desk's slots from the page: CSS places them in centimetres, the scene turns them into the table. */
function readDesk(
  panel: HTMLElement | null,
  region: HTMLElement | null,
  bar: HTMLElement | null,
  desk: Desk,
): FieldLayout | null {
  if (!panel || !region) return null;
  const sr = panel.getBoundingClientRect();
  const rr = region.getBoundingClientRect();
  const scale = rr.width / desk.w;
  const slots: FieldLayout["slots"] = {};
  for (const [id, s] of Object.entries(desk.slots)) {
    slots[id] = {
      cx: rr.left - sr.left + (s.x + s.w / 2) * scale,
      cy: rr.top - sr.top + (s.y + s.h / 2) * scale,
      w: s.w * scale,
      h: s.h * scale,
    };
  }
  const b = bar?.getBoundingClientRect();
  const top = b && b.bottom > sr.top && b.bottom < sr.top + sr.height * 0.5 ? b.bottom - sr.top : 72;
  return { scale, width: sr.width, height: sr.height, top, slots };
}

/** What a panel's words leave free under them (--fd-room). On phones the desk is drawn to fit into it. */
function fitRoom(panel: HTMLElement) {
  const copy = panel.querySelector<HTMLElement>(".fd-copy");
  if (copy) panel.style.setProperty("--fd-room", `${panel.clientHeight - copy.offsetTop - copy.offsetHeight}px`);
}

const slotStyle = (s: Box): CSSProperties => ({
  left: `calc(${s.x} * var(--fd-cm))`,
  top: `calc(${s.y} * var(--fd-cm))`,
  width: `calc(${s.w} * var(--fd-cm))`,
  height: `calc(${s.h} * var(--fd-cm))`,
});

const regionStyle = (d: Desk): CSSProperties => ({
  width: `calc(${d.w} * var(--fd-cm))`,
  height: `calc(${d.h} * var(--fd-cm))`,
});

/** Letters rise from a mask and settle in width, like the hero's name. */
function Kinetic({
  text,
  id,
  className,
  as: Tag = "h3",
}: {
  text: string;
  id?: string;
  className: string;
  as?: "h1" | "h3" | "h4";
}) {
  let i = 0;
  const words = text.split(" ");
  return (
    <Tag id={id} className={className}>
      {words.map((word, w) => (
        <span key={w}>
          <span className="fd-word">
            {Array.from(word).map((ch) => {
              const k = i++;
              return (
                <span key={k} className="fd-letter" style={{ "--i": k } as CSSProperties} aria-hidden="true">
                  {ch}
                </span>
              );
            })}
          </span>
          {w < words.length - 1 ? " " : null}
        </span>
      ))}
      <span className="sr-only">{text}</span>
    </Tag>
  );
}

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- printed text, every word from field-data ---------- */

const KIT_TEXT: KitText = {
  back: {
    kicker: "THE RECORD",
    big: ["SIX", "YEARS"],
    lines: ["SEVERAL HUNDRED MATCHES", "USUALLY THE ONLY OFFICIAL"],
    foot: ["USSF CERTIFIED REFEREE", D.refereePeriod.upper],
  },
  label: {
    title: "MATCH NOTES",
    org: D.referee.org,
    place: D.referee.location.toUpperCase(),
    dates: D.refereePeriod.upper,
  },
};

const COURT_TEXT: CourtText = {
  form: "GAME PLAN",
  team: "7TH AND 8TH GRADE",
  org: D.coach.org,
  dates: D.coachPeriod.upper,
};

const MAP_TEXT: MapText = {
  title: "GREECE 2026",
  lines: [`${D.flightsWord.toUpperCase()} FLIGHTS, ${D.airportsTotal} AIRPORTS`, D.termDates.toUpperCase()],
  note: ["NOT TO SCALE. THE ATLANTIC IS SHORTENED;", "THE AEGEAN IS ENLARGED THREE TIMES."],
  band: "ATLANTIC, SHORTENED",
  detail: "THE AEGEAN, ENLARGED 3X",
};

/** The coaching line, split so phones can show the facts and leave out the detail. */
const [COACH_CORE, COACH_MORE] = (() => {
  const line = D.coach.points[0].replace(/\.$/, "");
  const cut = line.indexOf(", running");
  return cut > 0 ? [line.slice(0, cut), line.slice(cut + 2)] : [line, ""];
})();

function TripSummary() {
  return (
    <>
      <p className="fd-lede fd-lede--trip">
        {upperFirst(D.weeksWord)} weeks based in Athens on Northeastern’s summer program at {D.campus},{" "}
        {D.termDates}
        <span className="fd-more">
          : {D.coursesWord} courses, trips to Santorini and Crete, and one same-day run to Rome
        </span>
        .
      </p>
      <ul className="fd-stats">
        <li>
          <b>{D.flightsTotal}</b> flights
        </li>
        <li>
          <b>{D.airportsTotal}</b> airports
        </li>
        <li>
          <b>{D.inTheAir}</b> in the air
        </li>
      </ul>
    </>
  );
}

const PANELS = [
  { id: "kit", step: "Referee" },
  { id: "court", step: "Court" },
  { id: "trip", step: "Greece" },
] as const;

/* ---------- the chapter ---------- */

/**
 * "Off the field". On the home page (variant "home") three desks share one
 * pinned track. variant "trip" is the trip desk alone, the opener of
 * /greece-2026: the page's own title, a shorter scroll, and the same map,
 * pencil, counter, and flight log.
 */
export function ChapterField({ variant = "home" }: { variant?: "home" | "trip" } = {}) {
  const tripOnly = variant === "trip";
  // Opening /greece-2026, the trip desk waits for the first idle moment before it loads three.js
  // and builds its scene, so the page paints and hydrates first (as the home hero does).
  const idle = useAfterIdle();
  // Opening /greece-2026 on a phone, the desk is a still until the first scroll or touch.
  const [wake] = usePhoneWake();
  const [tripLive, setTripLive] = useState(false);
  const [stillGone, setStillGone] = useState(false);
  const onTripReady = useCallback(() => {
    setTripLive(true);
    window.setTimeout(() => setStillGone(true), 800);
  }, []);
  if (tripOnly) {
    for (const theme of ["light", "dark"] as const) {
      preload(TRIP_STILL[theme], { as: "image", media: `${PHONE} and (prefers-color-scheme: ${theme})` });
    }
  }
  const plan = tripOnly ? TRIP_PLAN : HOME_PLAN;
  /** How many desks are on the track, and where the trip sits among them. */
  const n = tripOnly ? 1 : 3;
  const T = tripOnly ? 0 : 2;
  const section = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const kitPanel = useRef<HTMLElement>(null);
  const courtPanel = useRef<HTMLElement>(null);
  const tripPanel = useRef<HTMLElement>(null);
  const kitRegion = useRef<HTMLDivElement>(null);
  const courtRegion = useRef<HTMLDivElement>(null);
  const tripRegion = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLDivElement>(null);
  const courtApi = useRef<CourtApi | null>(null);
  const trip = useRef<TripState>({ draw: 0, shown: LEGS.length, scrolled: false });
  const posRef = useRef(0);
  const bus = useMemo(() => createBus(), []);

  const mounted = useMounted();
  const reduced = useReducedMotion();
  const dark = useDarkTheme();
  const webgl = useWebGL(FieldScene);
  const fonts = useDeskFonts(section);
  // A window too low for a desk (a phone on its side) would never show the bottom of a pinned one.
  const roomy = useMedia("(min-height: 520px)");
  const mode: "track" | "stack" = mounted && roomy && !reduced ? "track" : "stack";

  const [live, setLive] = useState<readonly boolean[]>(() => Array<boolean>(n).fill(false));
  /** The live desks as the scroll handler last set them (it decides from what is live now). */
  const liveNow = useRef<readonly boolean[]>(live);
  // Desks set up in pauses: the first before the section is reached, each next one while the one before it is in view
  // (see the track below). Set-ups mid-scroll were the hitches; two desks setting up at once, the worst of them.
  const ahead = useMountAhead(section, { near: 1.5 });
  const aheadRef = useRef(false);
  const approved = useRef<Set<number>>(new Set());
  const kick = useRef<() => void>(() => {});
  // Letting a desk go destroys its WebGL context, itself a long task on some GPUs (141 ms in a profile): it waits for a
  // pause too, one desk per pause. `letGo` says a pause has come; `releasing` cancels the wait.
  const letGo = useRef(false);
  const releasing = useRef<(() => void) | null>(null);
  const [seen, setSeen] = useState<readonly boolean[]>(() => Array<boolean>(n).fill(false));
  const [active, setActive] = useState(0);
  const [flight, setFlight] = useState({ done: 0, current: 0 });
  const [flipChoice, setFlipChoice] = useState<boolean | null>(null);
  const [blowKey, setBlowKey] = useState(0);
  const [shown, setShown] = useState(LEGS.length);
  // The record is the real state: reduced motion shows it from the start.
  const flipped = flipChoice ?? reduced;

  const panels = useMemo(() => (tripOnly ? [tripPanel] : [kitPanel, courtPanel, tripPanel]), [tripOnly]);
  const readKit = useCallback(() => readDesk(kitPanel.current, kitRegion.current, bar.current, KIT), []);
  const readCourt = useCallback(() => readDesk(courtPanel.current, courtRegion.current, bar.current, COURT), []);
  const readTrip = useCallback(() => readDesk(tripPanel.current, tripRegion.current, bar.current, TRIP), []);

  // In the stack (reduced motion, or before scripts run) the trip shows the flights chosen with the buttons.
  useEffect(() => {
    trip.current.shown = shown;
    trip.current.scrolled = mode === "track";
    bus.emit();
  }, [shown, mode, bus]);

  // Once the reader is past the desks their slide gives its scroll back too: one screen, and the buttons slide it.
  const [left] = useState(() => (tripOnly ? null : recallStory("desks")));
  const [loose, setLoose] = useState(left?.over ?? false);
  const deskRef = useRef(left?.over ? left.far : 2);
  const sliding = useRef<(() => void) | null>(null);

  // The flights are drawn once: scrolling back up leaves them on the map.
  const flights = usePlayOnce(
    tripOnly ? "trip" : "field",
    pin,
    stage,
    (p) => {
      const draw = drawnAt(plan, p);
      trip.current.draw = draw;
      trip.current.scrolled = true;
      bus.emit();
      const f = flightAt(draw);
      setFlight((prev) => (prev.done === f.done && prev.current === f.current ? prev : f));
    },
    // On the trip's own page the desk opens it, and on a slow phone the scroll can be ahead of it.
    { on: mode === "track", wait: tripOnly && webgl !== false && !tripLive, lead: loose ? 0 : plan.slide, tail: onceOf(plan), glide: 7 },
  );

  /* The track: one scroll listener drives the slide and which desks are live. */
  useEffect(() => {
    if (mode !== "track") return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const p = pin.current;
      const st = stage.current;
      const tr = track.current;
      const sec = section.current;
      if (!p || !st || !tr || !sec) return;
      const pos = tripOnly ? 0 : loose ? deskRef.current : deskAt(flights.units());
      posRef.current = pos;
      writeStyle(tr, "transform", `translate3d(${((-pos * 100) / n).toFixed(4)}%, 0, 0)`, "translate3d(0.0000%, 0, 0)");
      const sr = sec.getBoundingClientRect();
      const near = sr.bottom > -innerHeight * 0.5 && sr.top < innerHeight * 1.5;
      const inView = sr.top < innerHeight * 0.6 && sr.bottom > innerHeight * 0.4;
      const idx = Math.round(pos);
      setActive(idx);
      const wanted = (was: boolean, i: number) => {
        // Before the section: only the first desk, and only once a pause has set it up ahead of time.
        if (!near) return i === 0 && aheadRef.current && sr.top > 0;
        // On a desk, or well into the slide toward it: live.
        if (pos > i - 0.85 && pos < i + 0.995) return true;
        // The desk after the one in view sets up in a pause (its set-up takes a moment); one at a time.
        if (pos > i - 1.45 && pos < i + 0.995 && (approved.current.has(i) || i === 0)) return true;
        // A desk lets go once it is well out of sight.
        if (pos >= i + 1.25 || pos <= i - 1.75) return false;
        return was;
      };
      const prev = liveNow.current;
      let waiting = false;
      let freed = false;
      const next = prev.map((was, i) => {
        const want = wanted(was, i);
        if (!was || want) return want;
        // Out of sight: gone in a pause, one per pause.
        if (letGo.current && !freed) {
          freed = true;
          return false;
        }
        waiting = true;
        return true;
      });
      letGo.current = false;
      if (waiting && !releasing.current) {
        releasing.current = whenPaused(() => {
          releasing.current = null;
          letGo.current = true;
          kick.current();
        }, 60000);
      }
      if (!next.every((v, i) => v === prev[i])) {
        liveNow.current = next;
        setLive(next);
      }
      if (inView) setSeen((prev) => (prev[idx] ? prev : prev.map((v, i) => v || i === idx)));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    kick.current = onScroll;
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      kick.current = () => {};
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
      releasing.current?.();
      releasing.current = null;
    };
  }, [mode, flights, tripOnly, n, loose]);

  // The page rests with the desks wholly off the screen, and they were seen or are behind the reader: the slide goes.
  useEffect(() => {
    if (tripOnly || loose || mode !== "track") return;
    return giveWith(() => {
      const p = pin.current;
      if (!p) return null;
      const r = p.getBoundingClientRect();
      const past = r.bottom <= 0;
      if (!past && (r.top < innerHeight || trip.current.draw < 0.999)) return null;
      return () => {
        const before = p.getBoundingClientRect().height;
        deskRef.current = past ? 2 : 0;
        flushSync(() => setLoose(true));
        if (!past) return 0;
        const gone = before - p.getBoundingClientRect().height;
        const whole = Math.floor(gone + 1e-3);
        p.style.setProperty("--fd-odd", `${Math.max(0, gone - whole).toFixed(3)}px`);
        return whole;
      };
    });
  }, [tripOnly, loose, mode]);
  useEffect(() => {
    if (tripOnly) return;
    const path = location.pathname;
    const desk = deskRef;
    return () => {
      sliding.current?.();
      keepStory(path, "desks", { far: Math.round(desk.current), told: 0, over: loose });
    };
  }, [tripOnly, loose]);

  // The first desk's head start, from a pause before the section is reached.
  useEffect(() => {
    aheadRef.current = ahead;
    kick.current();
  }, [ahead]);

  // While a desk is in view, the next one sets up in the next pause.
  useEffect(() => {
    if (mode !== "track" || active + 1 >= n) return;
    const next = active + 1;
    return whenPaused(() => {
      approved.current.add(next);
      kick.current();
    }, 60000);
  }, [mode, active, n]);

  /* The stack: each desk goes live as it nears the screen. */
  useEffect(() => {
    if (mode !== "stack") return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const i = panels.findIndex((p) => p.current === e.target);
          if (i < 0) continue;
          setLive((prev) =>
            prev[i] === e.isIntersecting ? prev : prev.map((v, k) => (k === i ? e.isIntersecting : v)),
          );
          if (e.isIntersecting) setSeen((prev) => (prev[i] ? prev : prev.map((v, k) => v || k === i)));
        }
      },
      { rootMargin: "50% 0px" },
    );
    panels.forEach((p) => p.current && io.observe(p.current));
    return () => io.disconnect();
  }, [mode, panels]);

  useEffect(() => {
    const els = panels.flatMap((p) => (p.current ? [p.current] : []));
    const ro = new ResizeObserver(() => els.forEach(fitRoom));
    for (const el of els) {
      ro.observe(el);
      const copy = el.querySelector(".fd-copy");
      if (copy) ro.observe(copy);
    }
    return () => ro.disconnect();
  }, [panels]);

  /* The yellow card turns itself over once, a moment after the kit comes into view. */
  useEffect(() => {
    if (tripOnly || flipChoice !== null || reduced || !live[0]) return;
    const el = kitPanel.current;
    if (!el) return;
    let timer = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        window.clearTimeout(timer);
        if (e.isIntersecting) timer = window.setTimeout(() => setFlipChoice((v) => (v === null ? true : v)), 1100);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
    };
  }, [tripOnly, flipChoice, reduced, live]);

  /* Scroll to a desk, in screens from the start of the track. */
  const scrollToScreens = useCallback(
    (s: number, smooth: boolean) => window.scrollTo({ top: flights.scrollAt(s) + 1, behavior: smooth ? "smooth" : "auto" }),
    [flights],
  );

  const goPanel = (i: number) => {
    if (mode === "track" && loose) {
      sliding.current?.();
      sliding.current = slideDesks(deskRef, i, () => kick.current());
    } else if (mode === "track") scrollToScreens(PANEL_AT[i], true);
    else panels[i].current?.scrollIntoView({ block: "start" });
  };

  /* Keyboard focus inside a desk that is off to the side brings that desk in. */
  const onPanelFocus = (i: number) => {
    if (mode !== "track") return;
    if (Math.round(posRef.current) === i) return;
    if (loose) {
      sliding.current?.();
      deskRef.current = i;
      kick.current();
    } else scrollToScreens(PANEL_AT[i], false);
  };

  const shownFlights = mode === "track" ? flight.done : shown;
  const stepFlight = (dir: 1 | -1) => {
    const target = Math.min(LEGS.length, Math.max(0, shownFlights + dir));
    if (mode === "track") flights.show(target === 0 ? 0 : placeOf(plan, drawFor(progressAfterLeg(target - 1))));
    else setShown(target);
  };

  /* The night lamp's pool on the mat follows the pointer. */
  const trackLamp = (e: React.PointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${(e.clientX - r.left).toFixed(0)}px`);
    el.style.setProperty("--my", `${(e.clientY - r.top).toFixed(0)}px`);
  };

  const ready = webgl && fonts;
  // Without WebGL there are no objects: the controls that only move them go, and the count is the plain total.
  const noGL = webgl === false;
  const counterRow = flight.current > 0 ? D.LOG[Math.min(D.LOG.length, flight.current) - 1] : null;
  const stackRow = shown > 0 ? D.LOG[shown - 1] : null;
  const row = mode === "track" ? counterRow : stackRow;
  const count = noGL ? D.flightsTotal : mode === "track" ? flight.done : shown;

  return (
    <section
      ref={section}
      className={tripOnly ? "fd fd--trip" : "fd"}
      id={tripOnly ? "route" : "off-the-field"}
      data-mode={mode}
      data-section={tripOnly ? `${CHAPTERS.field.n} / ${D.greeceTitle}` : sectionLabel("field")}
      aria-labelledby={tripOnly ? "greece-title" : "fd-title"}
    >
      <div
        ref={pin}
        className="fd-pin"
        style={{ "--fd-slide": loose ? 0 : plan.slide, "--fd-once": onceOf(plan), "--told": flights.told } as CSSProperties}
      >
        <div ref={stage} className="fd-stage">
          {!tripOnly && (
            <div ref={bar} className="fd-bar">
              <h2 id="fd-title" className="fd-bar__title">
                <span className="fd-dot" aria-hidden="true" />
                <span className="fd-bar__long">{sectionLabel("field")}</span>
              </h2>
              <nav className="fd-steps" aria-label="Off the field">
                {PANELS.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    className="fd-step"
                    aria-current={active === i ? "step" : undefined}
                    onClick={() => goPanel(i)}
                  >
                    <span className="fd-step__n" aria-hidden="true">
                      {i + 1}
                    </span>
                    {p.step}
                  </button>
                ))}
              </nav>
            </div>
          )}

          <div ref={track} className="fd-track">
            {!tripOnly && (
              <>
                {/* ---------- 1. the referee's kit ---------- */}
                <article
                  ref={kitPanel}
                  className="fd-panel fd-kit"
                  aria-labelledby="fd-kit-title"
                  data-seen={seen[0] || undefined}
                  onFocus={() => onPanelFocus(0)}
                  onPointerMove={trackLamp}
                >
                  <div className="fd-mat" aria-hidden="true" />
                  <div className="fd-copy">
                    <p className="fd-kicker">{fig("field")}A / The referee’s kit</p>
                    <Kinetic id="fd-kit-title" className="fd-title" text="Six years as a referee" />
                    <p className="fd-lede">
                      I {lowerFirst(D.referee.points[0])} I {lowerFirst(D.referee.points[1])}
                    </p>
                    <dl className="fd-facts">
                      <div>
                        <dt>Role</dt>
                        <dd>{D.referee.role}</dd>
                      </div>
                      <div>
                        <dt>Where</dt>
                        <dd>
                          {D.referee.org}, {D.referee.location}
                        </dd>
                      </div>
                      <div>
                        <dt>When</dt>
                        <dd>{D.referee.period}</dd>
                      </div>
                    </dl>
                    <p className="fd-aside">
                      I refereed for six years before I <Link href={D.DS3000.href}>{D.DS3000.label}</Link>.
                    </p>
                    {!noGL && (
                      <div className="fd-actions">
                        <button
                          type="button"
                          className="fd-btn fd-btn--primary"
                          aria-pressed={flipped}
                          onClick={() => setFlipChoice(!flipped)}
                        >
                          Turn the card over
                        </button>
                        <button type="button" className="fd-btn" onClick={() => setBlowKey((k) => k + 1)}>
                          Blow the whistle
                        </button>
                      </div>
                    )}
                    <p className="sr-only">
                      The back of the yellow card reads: six years, several hundred matches, usually the only official.
                    </p>
                  </div>
                  <div ref={kitRegion} className="fd-region" style={regionStyle(KIT)} aria-hidden="true">
                    {Object.entries(KIT.slots).map(([id, s]) => (
                      <span key={id} className="fd-slot" data-id={id} style={slotStyle(s)} />
                    ))}
                  </div>
                  <div className="fd-region fd-region--over" style={regionStyle(KIT)} aria-hidden="true">
                    <span
                      key={blowKey}
                      className="fd-blast"
                      data-on={blowKey > 0 || undefined}
                      style={{
                        left: `calc(${KIT.slots.whistle.x} * var(--fd-cm))`,
                        top: `calc(${KIT.slots.whistle.y + KIT.slots.whistle.h * 0.38} * var(--fd-cm))`,
                      }}
                    >
                      <i />
                      <i />
                      <i />
                    </span>
                  </div>
                  <p className="fd-fig" aria-hidden="true">
                    {fig("field")}A / The kit, to scale.{noGL ? null : " Tap the card or the whistle."}
                  </p>
                  {ready && live[0] && (
                    <div className="fd-canvas" aria-hidden="true">
                      <FieldScene
                        panel="kit"
                        stage={kitPanel}
                        readLayout={readKit}
                        fonts={fonts}
                        dark={dark}
                        reduced={reduced}
                        text={KIT_TEXT}
                        flipped={flipped}
                        onFlip={() => setFlipChoice(!flipped)}
                        blowKey={blowKey}
                        onBlow={() => setBlowKey((k) => k + 1)}
                      />
                    </div>
                  )}
                </article>

                {/* ---------- 2. the court ---------- */}
                <article
                  ref={courtPanel}
                  className="fd-panel fd-court"
                  aria-labelledby="fd-court-title"
                  data-seen={seen[1] || undefined}
                  onFocus={() => onPanelFocus(1)}
                  onPointerMove={trackLamp}
                >
                  <div className="fd-mat" aria-hidden="true" />
                  <div className="fd-copy">
                    <p className="fd-kicker">{fig("field")}B / The court</p>
                    <p className="fd-eyebrow">Tennis</p>
                    <Kinetic id="fd-court-title" className="fd-title" text={D.TENNIS} />
                    {!noGL && (
                      <div className="fd-actions">
                        <button
                          type="button"
                          className="fd-btn fd-btn--primary"
                          onClick={() => courtApi.current?.toss()}
                          disabled={!ready}
                        >
                          Throw the ball
                        </button>
                      </div>
                    )}
                    <div className="fd-coach">
                      <h4 className="fd-subtitle">Youth basketball coach, 7th and 8th grade</h4>
                      <p className="fd-lede">
                        {D.coach.org}, {D.coachPeriod.long}. I {lowerFirst(COACH_CORE)}
                        {COACH_MORE ? <span className="fd-more">, {COACH_MORE}</span> : null}.
                      </p>
                    </div>
                  </div>
                  <div ref={courtRegion} className="fd-region" style={regionStyle(COURT)} aria-hidden="true">
                    {Object.entries(COURT.slots).map(([id, s]) => (
                      <span key={id} className="fd-slot" data-id={id} style={slotStyle(s)} />
                    ))}
                  </div>
                  <p className="fd-fig" aria-hidden="true">
                    {fig("field")}B / The court, to scale.
                    {noGL ? null : " Drag the ball and let go. The play on the clipboard is illustrative."}
                  </p>
                  {ready && live[1] && (
                    <>
                      <div className="fd-canvas" aria-hidden="true">
                        <FieldScene
                          panel="court"
                          stage={courtPanel}
                          readLayout={readCourt}
                          fonts={fonts}
                          dark={dark}
                          reduced={reduced}
                          text={COURT_TEXT}
                          apiRef={courtApi}
                          handleRef={handle}
                          drop={mode === "track" && seen[1]}
                        />
                      </div>
                      <div
                        ref={handle}
                        className="fd-handle"
                        aria-hidden="true"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          courtApi.current?.grab(e.nativeEvent);
                        }}
                      />
                    </>
                  )}
                </article>
              </>
            )}

            {/* ---------- 3. the trip ---------- */}
            <article
              ref={tripPanel}
              className="fd-panel fd-trip"
              aria-labelledby={tripOnly ? "greece-title" : "fd-trip-title"}
              data-seen={seen[T] || undefined}
              data-live={(tripOnly && tripLive) || undefined}
              onFocus={() => onPanelFocus(T)}
              onPointerMove={trackLamp}
            >
              <div className="fd-mat" aria-hidden="true" />
              <div className="fd-copy">
                {tripOnly ? (
                  <>
                    <p className="fd-kicker">
                      {fig("field")}C / {D.greeceEyebrow}
                    </p>
                    {/* Plain text, not risen letter by letter: as the page title it should be on screen at
                        first paint (letters split into spans are each too small to be the largest paint, so
                        the page waited on script for its LCP). The pencil on the map is the motion here. */}
                    <h1 id="greece-title" className="fd-title">
                      {D.greeceTitle}
                    </h1>
                    <p className="fd-sub">{D.greeceSubtitle}</p>
                    <ul className="fd-stats fd-stats--page">
                      <li>
                        <b>{D.weeks}</b> weeks
                      </li>
                      <li>
                        <b>{D.coursesAbroad}</b> courses, <b>{D.gpaAbroad}</b>
                      </li>
                      <li>
                        <b>{D.flightsTotal}</b> flights
                      </li>
                      <li>
                        <b>{D.inTheAir}</b> in the air
                      </li>
                    </ul>
                  </>
                ) : (
                  <>
                    <p className="fd-kicker">{fig("field")}C / Greece 2026</p>
                    <Kinetic
                      id="fd-trip-title"
                      className="fd-title"
                      text={`${upperFirst(D.flightsWord)} flights in ${D.weeksWord} weeks`}
                    />
                  </>
                )}
                <div className="fd-counter" aria-hidden="true">
                  <span key={count} className="fd-counter__n">
                    {D.pad2(count)}
                  </span>
                  <span className="fd-counter__side">
                    <span className="fd-counter__of">/{D.pad2(D.flightsTotal)}</span>
                    <span className="fd-counter__label">{noGL ? "flights" : "flights drawn"}</span>
                  </span>
                </div>
                <p className="fd-now" aria-hidden="true">
                  {noGL ? (
                    <>{D.termDates}</>
                  ) : row ? (
                    <>
                      <span className="fd-now__n">{D.pad2(row.n)}</span> {row.fromCity} to {row.toCity}, {row.day},{" "}
                      {row.air} in the air
                    </>
                  ) : (
                    <>Scroll, and the pencil draws each flight in order.</>
                  )}
                </p>
                {!tripOnly && <TripSummary />}
                <div className="fd-actions">
                  {!noGL && (
                    <>
                      <button
                        type="button"
                        className="fd-btn fd-btn--icon"
                        onClick={() => stepFlight(-1)}
                        disabled={shownFlights <= 0}
                      >
                        <Arrow to="back" />
                        <span className="sr-only">Previous flight</span>
                      </button>
                      <button
                        type="button"
                        className="fd-btn fd-btn--icon"
                        onClick={() => stepFlight(1)}
                        disabled={shownFlights >= D.flightsTotal}
                      >
                        <Arrow to="next" />
                        <span className="sr-only">Next flight</span>
                      </button>
                    </>
                  )}
                  {tripOnly ? (
                    <a className="fd-btn fd-btn--primary" href="#flight-log">
                      The flight log <Arrow to="down" />
                    </a>
                  ) : (
                    <Link className="fd-btn fd-btn--primary" href="/greece-2026">
                      Greece 2026 <Arrow to="out" />
                    </Link>
                  )}
                </div>
                {!noGL && (
                  <p className="sr-only" aria-live="polite">
                    {count} of {D.flightsTotal} flights drawn on the map.
                  </p>
                )}
              </div>
              <div ref={tripRegion} className="fd-region" style={regionStyle(TRIP)} aria-hidden="true">
                {tripOnly && !noGL && !stillGone && (
                  <CanvasStill sources={TRIP_STILL} width={1200} height={834} className="fd-trip-still" />
                )}
                {Object.entries(TRIP.slots).map(([id, s]) => (
                  <span key={id} className="fd-slot" data-id={id} style={slotStyle(s)}>
                    {id === "map" && tripOnly && noGL && fonts && <FieldStill fonts={fonts} text={MAP_TEXT} />}
                  </span>
                ))}
              </div>
              <p className="fd-fig" aria-hidden="true">
                {fig("field")}C / The trip. Not to scale: the Atlantic is shortened and the Aegean enlarged.
              </p>
              {ready && live[T] && (!tripOnly || (idle && wake)) && (
                <div className="fd-canvas" aria-hidden="true">
                  <FieldScene
                    onReady={tripOnly ? onTripReady : undefined}
                    panel="trip"
                    stage={tripPanel}
                    readLayout={readTrip}
                    fonts={fonts}
                    dark={dark}
                    reduced={reduced}
                    text={MAP_TEXT}
                    state={trip}
                    subscribe={bus.on}
                  />
                </div>
              )}
            </article>
          </div>
        </div>
      </div>

      {/* ---------- the flight log, a departures board (the Greece page's; home links there) ---------- */}
      {tripOnly && (
      <div className="fd-log" id="flight-log">
        <h2 className="fd-log__title">The flight log</h2>
        <FlightBoard />
      </div>
      )}
    </section>
  );
}
