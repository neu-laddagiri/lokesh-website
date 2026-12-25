"use client";

import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { PHONE, usePhoneWake } from "@/components/v4/desk/kit/canvas-still";
import { useDarkTheme, useServerRender } from "@/components/v4/desk/kit/hooks";
import { useNear } from "@/components/v5/kit/use-near";
import "./stage-still.css";

/*
 * On a phone a story's scene waits for the visitor's first scroll, touch, key or wheel, so the page's first seconds go
 * to the page and not to three.js. Until the scene has drawn, a still of the stage's opening frame stands in, captured
 * in each theme by tools/v5/stage-stills.mjs as public/v5/stills/<key>-<theme>.webp. The camera frames a squarer stage
 * from nearer, so each still has a second copy (<key>-<theme>-short.webp) for stages at least SHORT wide for their
 * height: the stage of a phone browser with its toolbars showing. The first is the stage at 390 by 844 (54% of the
 * screen's height), the second at 390 by 664. The laptop that opens /projects has one too.
 */

type Still = {
  /**
   * The opening shot's fit (camera.ts). A stage narrower than the shot's fit makes the camera stand back to keep the
   * model's width; a wider one keeps its height. The still is scaled the same way, so it lines up on any phone.
   */
  fit: number;
  /** The short copy's fit, where a squarer stage opens on another shot. */
  shortFit?: number;
};

/**
 * Stills by key: a project id, or a course slug for a course's own story. Only stages a phone reaches early have one,
 * and only those with something on them at the start: the NFL story's binders and the portfolio's resume drop in after.
 */
const STILLS: Record<string, Still> = {
  "banking-fraud": { fit: 0.65, shortFit: 1 },
  cardedge: { fit: 1.05 },
  "costco-chile": { fit: 2.15 },
  "honors-storymap": { fit: 1 },
  "ig-wrapped": { fit: 1.35 },
  "malaysia-poster": { fit: 1.5 },
  "more-than-a-game": { fit: 1.05 },
  parthenon: { fit: 1.05 },
  projects: { fit: 1.03 },
  "rate-shifts": { fit: 1.05 },
  referee: { fit: 1.04 },
  "sec-football": { fit: 1.66 },
  "seoul-nyc-tourism": { fit: 1.3 },
  "shms-rollout": { fit: 0.85 },
  "spotify-match": { fit: 1.2 },
  "tesla-vs-ford": { fit: 1.15 },
  "tshirt-campaign": { fit: 0.72 },
  "vibe-check": { fit: 1.25 },
  af3116: { fit: 1.1 },
  cs1200: { fit: 1 },
  cs1210: { fit: 1.05 },
  cs1800: { fit: 1.19 },
  fina2201: { fit: 1.1 },
};

/** The stills' pixels: each stage at twice its size, 390 by 455.75 and 390 by 358.5. The short one is drawn centred. */
const W = 780;
const H = 912;
const H_SHORT = 718;
/** Stages at least this wide for their height get the short copy (story.css switches its width at the same aspect). */
const SHORT = 0.95;

const Key = createContext<string | null>(null);

/** Names the still for the story stage inside: a project id, or a course slug. */
export function StoryStill({ id, children }: { id: string; children: ReactNode }) {
  return <Key.Provider value={id}>{children}</Key.Provider>;
}

/**
 * Whether a stage's scene may mount: once the stage is near the screen, and on a phone only after the first scroll,
 * touch, key or wheel. Wide screens mount on approach, as before.
 */
export function useSceneWake(stage: RefObject<Element | null>) {
  const near = useNear(stage);
  const [awake] = usePhoneWake();
  return near && awake;
}

/** A still's width on a stage (its size container), as the camera would frame the opening shot there. */
function stillWidth(fit: number, h: number) {
  const r = W / h;
  const n = (v: number) => +v.toFixed(4);
  return fit > 0 ? `calc(${n(Math.max(r, fit))} * min(100cqh, 100cqw / ${n(fit)}))` : `calc(${n(r)} * 100cqh)`;
}

/*
 * Draws the theme's still into the canvas just before it, while the page parses (an inline script, long before the
 * page's own), on phones only. The stage on a phone is the screen's width by 54% of its height (300 px at least): the
 * window's size gives its shape before anything is laid out. Low priority: it is below the fold, behind the page.
 */
const DRAW = `(function(c){if(!c||!matchMedia(${JSON.stringify(PHONE)}).matches)return;var t=document.documentElement.classList.contains("dark")?"dark":"light",v=innerWidth/Math.max(.54*innerHeight,300)>=${SHORT}?"-short":"";c.__still=t+v;var i=new Image();i.fetchPriority="low";i.onload=function(){if(c.__still!==t+v)return;var g=c.getContext("2d");g.clearRect(0,0,c.width,c.height);g.drawImage(i,0,(c.height-i.height)/2)};i.src=c.getAttribute("data-src")+"-"+t+v+".webp"})(document.currentScript&&document.currentScript.previousElementSibling)`;

/** Draws a still unless the canvas already shows it (the inline script drew it, or nothing changed). */
function paintStill(c: HTMLCanvasElement & { __still?: string }, src: string, which: string, alive: () => boolean) {
  if (c.__still === which) return;
  c.__still = which;
  const img = new Image();
  img.onload = () => {
    if (!alive() || c.__still !== which) return;
    const g = c.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, (c.height - img.height) / 2);
  };
  img.src = `${src}-${which}.webp`;
}

/**
 * Phones: the stage's opening frame, from the first paint until its scene has drawn (then the still fades into it).
 * Every screen, when the scene can't be drawn (`stay`): the still is what the stage shows, for good. Place it after the
 * scene and before the labels: it covers the canvas while that fades in.
 */
export function StageStill({ live, stay = false, id }: { live: boolean; stay?: boolean; id?: string }) {
  const story = useContext(Key);
  const key = id ?? story;
  const still = key ? STILLS[key] : undefined;
  // Gone once the fade is over, so the picture is not kept in memory.
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!live) return;
    const t = window.setTimeout(() => setGone(true), 1200);
    return () => window.clearTimeout(t);
  }, [live]);
  if (!key || !still || (gone && live)) return null;
  const style = {
    "--still-w": stillWidth(still.fit, H),
    "--still-w-short": stillWidth(still.shortFit ?? still.fit, H_SHORT),
  } as CSSProperties;
  return (
    <div className="mdl-still" data-stay={stay || undefined} style={style} aria-hidden="true">
      <StillCanvas src={`/v5/stills/${key}`} stay={stay} />
    </div>
  );
}

/**
 * The still's canvas. A canvas, not an <img>: it stands in for a canvas, and an image this size would count as the
 * page's largest paint. After hydration the effect draws it for the stage's real shape and the theme, and again if
 * either changes (a client-side navigation runs no inline script; a phone turned on its side changes shape).
 */
function StillCanvas({ src, stay }: { src: string; stay: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dark = useDarkTheme();
  const fromServer = useServerRender();
  useEffect(() => {
    const c = ref.current;
    const box = c?.parentElement;
    if (!c || !box || !(stay || matchMedia(PHONE).matches)) return;
    let alive = true;
    const draw = () => {
      const r = box.getBoundingClientRect();
      if (!r.height) return;
      paintStill(c, src, (dark ? "dark" : "light") + (r.width / r.height >= SHORT ? "-short" : ""), () => alive);
    };
    const ro = new ResizeObserver(draw);
    ro.observe(box);
    return () => {
      alive = false;
      ro.disconnect();
    };
  }, [dark, src, stay]);
  return (
    <>
      <canvas ref={ref} className="mdl-still__canvas" width={W} height={H} data-src={src} />
      {fromServer && <script dangerouslySetInnerHTML={{ __html: DRAW }} />}
    </>
  );
}
