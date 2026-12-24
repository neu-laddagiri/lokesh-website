"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useDarkTheme, useDeskFonts, useNarrow, useReducedMotion, useServerRender, useWebGL } from "../../desk/kit/hooks";
import { guarded } from "../../desk/kit/scene-guard";
import { CanvasStill, type StillSources } from "../../desk/kit/canvas-still";
import { fig } from "../order";
import { IX_COURSES } from "./index-data";
import type { CardLayout } from "./course-card-scene";
import "./course-card.css";

const CourseCardScene = guarded(dynamic(() => import("./course-card-scene"), { ssr: false }));

/** The cut of mat the card lies on: 16.5 x 12.5 cm (course-card.css sizes it). */
const MAT_W = 16.5;

/** Each card at rest, for phones: tools/v5/card-stills.mjs captures them from the scene, at this size. */
const STILL = { width: 824, height: 700 };
const STILLS: readonly StillSources[] = IX_COURSES.map((c) => {
  const at = `/v5/stills/cards/${c.href.split("/").pop()}`;
  return { light: `${at}-light.webp`, dark: `${at}-dark.webp` };
});

/** True once the browser is idle after load, so the 3D never competes with first paint. */
function useIdle(enabled: boolean) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    // Fetch the scene code right away; mount it when the page is idle.
    void import("./course-card-scene");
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
  }, [enabled]);
  return idle;
}

/**
 * The course's own card from the index box, lying on its term's divider on a
 * cut of mat, at true scale. Decorative: the code and term are in the page's
 * HTML. `children` is the flat tile, kept for pages without WebGL (or without
 * JavaScript) and for any course the box does not hold.
 */
export function CourseCard({ href, children }: { href: string; children: ReactNode }) {
  const index = IX_COURSES.findIndex((c) => c.href === href);
  const course = index >= 0 ? IX_COURSES[index] : null;
  const wrap = useRef<HTMLDivElement>(null);
  const mat = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const webgl = useWebGL(CourseCardScene);
  const reduced = useReducedMotion();
  const dark = useDarkTheme();
  const fonts = useDeskFonts(wrap);
  // A phone shows a still of the card and builds no scene: the card only lies there (it leans to a mouse), and its
  // three.js was most of a course page's phone load. Until the width is known (server and hydration), no scene either.
  const phone = useNarrow();
  const early = useServerRender();
  const idle = useIdle(!early && !phone);
  const [ready, setReady] = useState(false);
  const mode = course && (phone || webgl !== false) ? "card" : "tile";

  const readLayout = useCallback((): CardLayout | null => {
    const m = mat.current;
    const g = layer.current;
    if (!m || !g) return null;
    const mr = m.getBoundingClientRect();
    const gr = g.getBoundingClientRect();
    const scale = mr.width / MAT_W;
    if (!scale) return null;
    return {
      scale,
      x: (mr.left + mr.width / 2 - (gr.left + gr.width / 2)) / scale,
      z: (mr.top + mr.height / 2 - (gr.top + gr.height / 2)) / scale,
    };
  }, []);

  const onReady = useCallback(() => setReady(true), []);

  return (
    <div ref={wrap} className="crs-card" data-mode={mode} data-ready={ready || undefined} aria-hidden="true">
      {children}
      {mode === "card" && course ? (
        <>
          <div ref={mat} className="crs-card-mat">
            <CanvasStill sources={STILLS[index]} width={STILL.width} height={STILL.height} className="crs-card-still" />
            <div ref={layer} className="crs-card-gl" data-ready={ready || undefined}>
              {idle && !phone && fonts ? (
                <CourseCardScene
                  stageRef={wrap}
                  readLayout={readLayout}
                  course={index}
                  fonts={fonts}
                  dark={dark}
                  reduced={reduced}
                  onReady={onReady}
                />
              ) : null}
            </div>
          </div>
          <p className="crs-card-fig">{fig("index")} / From the index box, to scale</p>
        </>
      ) : null}
    </div>
  );
}
