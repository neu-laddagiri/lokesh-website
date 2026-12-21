"use client";

import "./case-card.css";
import "./flat-card.css";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useDarkTheme, useDeskFonts, useReducedMotion, useWebGL } from "../../desk/kit/hooks";
import { fig } from "../order";
import { DECK } from "./deck-data";
import type { CaseCardGeometry } from "./case-card-scene";

const CaseCardScene = dynamic(() => import("./case-card-scene"), { ssr: false });

/** True once the browser is idle after load, so the 3D never competes with the page's first paint. */
function useIdle() {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    // Fetch the scene's code right away; mount it a moment later.
    void import("./case-card-scene");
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

const num = (cs: CSSStyleDeclaration, name: string, fallback: number) => {
  const v = parseFloat(cs.getPropertyValue(name));
  return Number.isFinite(v) ? v : fallback;
};

/**
 * The project's card from the home deck, at its real size on a piece of
 * cutting mat at the top of the case page. It drops onto the mat as the page
 * arrives, lifts and tilts toward the pointer, and otherwise rests. It is
 * decoration (aria-hidden): every fact on it is in the page's own text.
 */
export function CaseCard({ id }: { id: string }) {
  const at = DECK.findIndex((d) => d.entry.id === id);
  const root = useRef<HTMLDivElement>(null);
  const mat = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const dark = useDarkTheme();
  const webgl = useWebGL();
  const fonts = useDeskFonts(root);
  const idle = useIdle();

  const readGeometry = useCallback((): CaseCardGeometry | null => {
    const m = mat.current;
    const w = wrap.current;
    if (!m || !w) return null;
    const cs = getComputedStyle(m);
    const mr = m.getBoundingClientRect();
    const wr = w.getBoundingClientRect();
    const scale = mr.width / num(cs, "--dcc-w", 12.6);
    return {
      scale,
      width: wr.width,
      height: wr.height,
      cx: mr.left - wr.left + num(cs, "--dcc-cx", 6.3) * scale,
      cy: mr.top - wr.top + num(cs, "--dcc-cy", 7.7) * scale,
    };
  }, []);

  if (at < 0) return null;
  const d = DECK[at];

  return (
    <div ref={root} className="dcc" aria-hidden="true">
      <div ref={mat} className="dcc-mat">
        {webgl === false && (
          <div className="dcc-flat">
            <div className="dck-flat__card">
              <span className="dck-flat__kicker">{d.print.kicker}</span>
              <span className="dck-flat__title">{d.print.title}</span>
              <span className="dck-flat__value" style={{ "--len": d.print.value.length } as CSSProperties}>
                {d.print.value}
              </span>
              <span className="dck-flat__unit">{d.print.unit}</span>
            </div>
          </div>
        )}
      </div>
      <div ref={wrap} className="dcc-canvas">
        {webgl && fonts && idle && (
          <CaseCardScene root={root} readGeometry={readGeometry} print={d.print} fonts={fonts} dark={dark} reduced={reduced} />
        )}
      </div>
      <p className="dcc-fig">
        {fig("deck")} / Card {String(at + 1).padStart(2, "0")} of {DECK.length}
      </p>
    </div>
  );
}
