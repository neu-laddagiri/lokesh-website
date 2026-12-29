"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useDeskFonts, useReducedMotion } from "@/components/v4/desk/kit/hooks";
import { useNear } from "@/components/v5/kit/use-near";
import { createFlapBoard, type FlapBoard } from "./flap-board";
import { CHIPS, TRIPS, airText, cityOf, dayText, flightsOf, layoutOf, lettersOf, summary, type BoardMode, type TripId } from "./flight-lines";
import "./flight-board.css";

const LAYOUTS: Record<BoardMode, ReturnType<typeof layoutOf>> = { wide: layoutOf("wide"), middle: layoutOf("middle"), small: layoutOf("small") };
/** The same widths as the container queries in flight-board.css. */
const modeFor = (width: number): BoardMode => (width >= 900 ? "wide" : width >= 560 ? "middle" : "small");

/**
 * The flight log as an airport's split-flap board. Its letters turn once, the first time it is on the screen, and
 * again when a trip is picked: then the board shows that trip's flights and the rest goes blank. The same flights are a
 * table for screen readers (and for a page without scripts).
 */
export function FlightBoard() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const trips = useRef<HTMLDivElement>(null);
  /** The buttons are on the screen: their counts fly in. */
  const met = useNear(trips, "0px 0px -6% 0px");
  const fonts = useDeskFonts(root);
  const reduced = useReducedMotion();
  const [trip, setTrip] = useState<TripId>("all");
  /** What the drawing reads: it outlives the renders. */
  const board = useRef<{ it: FlapBoard | null; mode: BoardMode; trip: TripId; told: boolean; reduced: boolean }>({ it: null, mode: "wide", trip: "all", told: false, reduced: false });

  useEffect(() => {
    board.current.reduced = reduced;
  }, [reduced]);

  useEffect(() => {
    const el = canvas.current;
    if (!el || !fonts) return;
    const b = board.current;
    const it = createFlapBoard(el, fonts, CHIPS);
    b.it = it;
    const tell = (how: "now" | "turn") => {
      if (b.told) return;
      b.told = true;
      it.show(lettersOf(b.mode, flightsOf(b.trip)), b.reduced ? "now" : how, true);
    };
    let width = 0;
    const ro = new ResizeObserver(([e]) => {
      const w = e.contentRect.width;
      if (!w || Math.abs(w - width) < 0.5) return;
      width = w;
      b.mode = modeFor(w);
      it.size(LAYOUTS[b.mode], w, Math.min(devicePixelRatio || 1, 3));
      it.show(b.told ? lettersOf(b.mode, flightsOf(b.trip)) : [], "now");
    });
    ro.observe(el);
    // Its first rows are up: that is when it starts. Scrolled past already (Back, or a link further down), it is done.
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) tell("turn");
        else if (e.boundingClientRect.bottom < 0) tell("now");
        if (b.told) io.disconnect();
      },
      { rootMargin: "0px 0px -22% 0px" },
    );
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
      it.dispose();
      b.it = null;
    };
  }, [fonts]);

  const pick = (id: TripId) => {
    if (id === trip) return;
    setTrip(id);
    const b = board.current;
    b.trip = id;
    if (b.told) b.it?.show(lettersOf(b.mode, flightsOf(id)), b.reduced ? "now" : "turn");
  };

  const list = flightsOf(trip);
  return (
    <div ref={root} className="fb">
      <div className="fb-top">
        <p className="fb-note" aria-live="polite">
          {summary(trip)}
        </p>
        <div ref={trips} className="fb-trips" data-met={met || undefined} role="group" aria-label="Which flights the board shows">
          {TRIPS.map((t, i) => (
            <button key={t.id} type="button" className="fb-trip" aria-pressed={trip === t.id} aria-label={`${t.count} ${t.label} flights`} onClick={() => pick(t.id)}>
              <span className="fb-trip__n badge-pop" style={{ background: t.color, color: t.ink, "--i": i } as CSSProperties}>
                {t.count}
              </span>{" "}
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div className="fb-board" aria-hidden="true">
        <canvas ref={canvas} className="fb-canvas" />
      </div>
      {/* A table takes the width of its words whatever it is told, so what hides it is the box around it. */}
      <div className="fb-words">
        <table className="fb-table">
          <caption>The flights on the board</caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">From</th>
              <th scope="col">To</th>
              <th scope="col">Flight</th>
              <th scope="col">Departs</th>
              <th scope="col">Lands</th>
              <th scope="col">In the air</th>
            </tr>
          </thead>
          <tbody>
            {list.map((f) => (
              <tr key={f.id}>
                <td>{dayText(f.dateIso)}</td>
                <td>{cityOf(f.from)}</td>
                <td>{cityOf(f.to)}</td>
                <td>
                  {f.airline} {f.flightNumber}
                </td>
                <td>{f.departure}</td>
                <td>
                  {f.arrival}
                  {f.arrivalDayOffset ? ", the next day" : ""}
                </td>
                <td>{airText(f.durationMinutes)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
