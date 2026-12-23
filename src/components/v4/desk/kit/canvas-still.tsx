"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDarkTheme, useNarrow, useServerRender } from "./hooks";

/** The phone layout's break (the desk CSS and useNarrow use the same one). */
export const PHONE = "(max-width: 760px)";

/**
 * Whether a page-opening 3D scene may mount: at once on wide screens (callers keep their own idle
 * wait), and on phones only after the first scroll, touch, key or wheel. A phone's first seconds
 * then go to the page, while a still (CanvasStill) shows the scene. `request` wakes it early.
 * Server and hydration renders say asleep: they cannot know the width, and an effect of the hydration
 * render that saw "awake" would start what a phone should wait for (a scene's code, fetched ahead).
 */
export function usePhoneWake(): readonly [boolean, () => void] {
  const narrow = useNarrow();
  const early = useServerRender();
  const [woken, setWoken] = useState(false);
  const request = useCallback(() => setWoken(true), []);
  useEffect(() => {
    if (!narrow || woken) return;
    const go = () => setWoken(true);
    const events = ["scroll", "touchstart", "pointerdown", "keydown", "wheel"] as const;
    for (const e of events) addEventListener(e, go, { passive: true, once: true });
    return () => {
      for (const e of events) removeEventListener(e, go);
    };
  }, [narrow, woken]);
  return [!early && (!narrow || woken), request] as const;
}

export type StillSources = {
  light: string;
  dark: string;
  /** Smaller copies for screens that need under `smallUpTo` px across. */
  lightSmall?: string;
  darkSmall?: string;
  smallUpTo?: number;
};

/*
 * Draws the still for the page's theme into the canvas just before it. Inline, so it runs while
 * the page is still parsing, long before the page's own scripts: phones only (the stills are a
 * phone thing), the small copy on screens that cannot use the big one. Marks the canvas with what
 * it drew, so the component's effect only redraws after a theme change.
 */
const DRAW = `(function(c){if(!c||!matchMedia(${JSON.stringify(PHONE)}).matches)return;var d=document.documentElement.classList.contains("dark")?"dark":"light",s=c.getAttribute("data-"+d),m=c.getAttribute("data-"+d+"-small"),u=+c.getAttribute("data-small-up-to")||0;if(m&&innerWidth*devicePixelRatio<=u)s=m;c.__still=d;var i=new Image();i.onload=function(){var g=c.getContext("2d");g.clearRect(0,0,c.width,c.height);g.drawImage(i,0,0,c.width,c.height)};i.src=s})(document.currentScript&&document.currentScript.previousElementSibling)`;

/**
 * A still picture of a 3D scene in a canvas, standing in for the scene's own canvas until it
 * draws. A canvas, not an <img>: it is a placeholder for a canvas, and as an image it was counted
 * as the page's largest paint in place of the page's title. Light and dark copies; the page's
 * theme picks. After a client-side navigation (inline scripts do not run then) the effect draws it.
 */
export function CanvasStill({
  sources,
  width,
  height,
  className,
}: {
  sources: StillSources;
  width: number;
  height: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dark = useDarkTheme();
  const fromServer = useServerRender();
  useEffect(() => {
    const c = ref.current as (HTMLCanvasElement & { __still?: string }) | null;
    if (!c || !matchMedia(PHONE).matches) return;
    const theme = dark ? "dark" : "light";
    if (c.__still === theme) return;
    const small = theme === "dark" ? sources.darkSmall : sources.lightSmall;
    const src = small && innerWidth * devicePixelRatio <= (sources.smallUpTo ?? 0) ? small : sources[theme];
    const img = new Image();
    let live = true;
    img.onload = () => {
      if (!live) return;
      const g = c.getContext("2d");
      if (!g) return;
      g.clearRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      // Marked once drawn, so an effect that runs again before the image arrives (a theme change, React's
      // development double run) draws it instead of taking it as done.
      c.__still = theme;
    };
    img.src = src;
    return () => {
      live = false;
    };
  }, [dark, sources]);
  return (
    <>
      <canvas
        ref={ref}
        className={className}
        width={width}
        height={height}
        aria-hidden="true"
        data-light={sources.light}
        data-dark={sources.dark}
        data-light-small={sources.lightSmall}
        data-dark-small={sources.darkSmall}
        data-small-up-to={sources.smallUpTo}
      />
      {fromServer && <script dangerouslySetInnerHTML={{ __html: DRAW }} />}
    </>
  );
}
