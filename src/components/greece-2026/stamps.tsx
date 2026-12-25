import type { CSSProperties, ReactNode } from "react";
import { greeceFlights } from "@/lib/greece-flights";
import { greeceTimeline } from "@/lib/greece-2026";

/**
 * A rubber stamp for each place the trip landed, inked with that flight's own date and local time (greece-flights.ts).
 * The names run along the stamps' edges. They are pictures: the same facts are text in the stops and the flight log.
 */

type Stamp = {
  /** The stop it belongs to (greeceTimeline). */
  stop: string;
  flight: string;
  ink: string;
  box: readonly [number, number];
  /** Where the middle of the date sits. */
  mid: readonly [number, number];
  /** Paths the names run along, left to right. */
  over: string;
  under: string;
  top: string;
  foot: string;
  frame: ReactNode;
  /** A small sign of the place, drawn around 0,0. */
  sign: ReactNode;
};

const WAVE = "q 5 -5 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0";

const STAMPS: readonly Stamp[] = [
  {
    stop: "arrival",
    flight: "ei-440-out",
    ink: "athens",
    box: [120, 120],
    mid: [60, 60],
    over: "M 18 60 A 42 42 0 0 1 102 60",
    under: "M 8.5 60 A 51.5 51.5 0 0 0 111.5 60",
    top: "Athens",
    foot: "Greece",
    frame: (
      <>
        <circle cx="60" cy="60" r="57" strokeWidth="2.8" />
        <circle cx="60" cy="60" r="36.5" strokeWidth="1.4" />
      </>
    ),
    sign: <path d="M -12 -2 L 0 -9 L 12 -2 Z M -9 1 V 9 M -3 1 V 9 M 3 1 V 9 M 9 1 V 9 M -12 11 H 12" />,
  },
  {
    stop: "santorini",
    flight: "fr-1232-santorini-out",
    ink: "santorini",
    box: [156, 108],
    mid: [78, 54],
    over: "M 20 54 A 58 34.5 0 0 1 136 54",
    under: "M 9.5 54 A 68.5 45 0 0 0 146.5 54",
    top: "Santorini",
    foot: "Greece",
    frame: (
      <>
        <ellipse cx="78" cy="54" rx="75" ry="51" strokeWidth="2.8" />
        <ellipse cx="78" cy="54" rx="52" ry="29" strokeWidth="1.4" />
      </>
    ),
    sign: <path d="M -11 8 V 3 A 11 10 0 0 1 11 3 V 8 Z M 0 -7 V -13 M -2.6 -10.5 H 2.6" />,
  },
  {
    stop: "crete",
    flight: "fr-318-crete-out",
    ink: "crete",
    box: [120, 120],
    mid: [60, 60],
    over: "M 19.5 60 A 40.5 40.5 0 0 1 100.5 60",
    under: "M 10 60 A 50 50 0 0 0 110 60",
    top: "Chania",
    foot: "Crete",
    frame: (
      <>
        <path d="M 60 2.5 L 83 8.5 L 102.5 25 L 114 48 V 72 L 102.5 95 L 83 111.5 L 60 117.5 L 37 111.5 L 17.5 95 L 6 72 V 48 L 17.5 25 L 37 8.5 Z" strokeWidth="2.8" />
        <circle cx="60" cy="60" r="35.5" strokeWidth="1.4" strokeDasharray="3.2 2.6" />
      </>
    ),
    sign: <path d="M -5 10 L -3.2 -4 H 3.2 L 5 10 Z M -4.6 -4 H 4.6 M -2.6 -4 V -9 H 2.6 V -4 M -9 10 H 9 M 5.5 -7 L 11 -9.5 M 5.5 -6 L 11 -4 M -5.5 -7 L -11 -9.5 M -5.5 -6 L -11 -4" />,
  },
  {
    stop: "rome",
    flight: "fr-1199-rome-out",
    ink: "rome",
    box: [112, 124],
    mid: [56, 71],
    over: "M 16.5 112 V 56 A 39.5 39.5 0 0 1 95.5 56 V 112",
    under: "M 12 115.5 H 100",
    top: "Rome Fiumicino",
    foot: "Italy",
    frame: (
      <>
        <path d="M 3 121 V 56 A 53 53 0 0 1 109 56 V 121 Z" strokeWidth="2.8" />
        <path d="M 22 103 V 56 A 34 34 0 0 1 90 56 V 103 Z" strokeWidth="1.4" />
      </>
    ),
    sign: <path d="M -14 9 V -8 H 14 V 9 M -14 -4 H 14 M -11 9 V 3 A 3.4 3.4 0 0 1 -4.2 3 V 9 M -3.4 9 V 3 A 3.4 3.4 0 0 1 3.4 3 V 9 M 4.2 9 V 3 A 3.4 3.4 0 0 1 11 3 V 9" />,
  },
  {
    stop: "return",
    flight: "ei-137-return",
    ink: "boston",
    box: [176, 112],
    mid: [56, 56],
    over: "M 17.5 56 A 38.5 38.5 0 0 1 94.5 56",
    under: "M 8.5 56 A 47.5 47.5 0 0 0 103.5 56",
    top: "Boston",
    foot: "Mass.",
    frame: (
      <>
        <circle cx="56" cy="56" r="53" strokeWidth="2.8" />
        <circle cx="56" cy="56" r="33.5" strokeWidth="1.4" />
        {[28, 42, 56, 70, 84].map((y) => (
          <path key={y} d={`M ${56 + Math.sqrt(53 * 53 - (y - 56) ** 2) + 3} ${y} ${WAVE}`} strokeWidth="2.4" />
        ))}
      </>
    ),
    sign: <path d="M 0 -14 V -5 L -4.6 10 M 0 -5 L 4.6 10 M -17 4 H 17 M 0 -12 L -15.5 4 M 0 -12 L 15.5 4 M 0 -9 L -10.5 4 M 0 -9 L 10.5 4 M 0 -6 L -6 4 M 0 -6 L 6 4" strokeWidth="1.25" />,
  },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function StampArt({ stamp, where, style }: { stamp: Stamp; where: string; style?: CSSProperties }) {
  const flight = greeceFlights.find((f) => f.id === stamp.flight);
  if (!flight) return null;
  const [, month, day] = flight.arrivalDateIso.split("-").map(Number);
  const id = `gws-${where}-${stamp.stop}`;
  const [x, y] = stamp.mid;
  return (
    <span className="gws" data-ink={stamp.ink} aria-hidden style={style}>
      <svg viewBox={`0 0 ${stamp.box[0]} ${stamp.box[1]}`} style={{ aspectRatio: `${stamp.box[0]} / ${stamp.box[1]}` }}>
        <defs>
          <path id={`${id}-over`} d={stamp.over} />
          <path id={`${id}-under`} d={stamp.under} />
        </defs>
        <g fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
          {stamp.frame}
          <g transform={`translate(${x} ${y - 16})`} strokeWidth="1.5">
            {stamp.sign}
          </g>
        </g>
        <g fill="currentColor" textAnchor="middle">
          <text className="gws__name">
            <textPath href={`#${id}-over`} startOffset="50%">
              {stamp.top}
            </textPath>
          </text>
          <text className="gws__foot">
            <textPath href={`#${id}-under`} startOffset="50%">
              {stamp.foot}
            </textPath>
          </text>
          <text className="gws__date" x={x} y={y + 13}>
            {day} {MONTHS[month - 1]}
          </text>
          <text className="gws__time" x={x} y={y + 25}>
            {flight.arrival}
          </text>
        </g>
      </svg>
    </span>
  );
}

/** The stamp beside a stop's text, on a narrow screen: the lines run around it. */
export function StopStamp({ stop }: { stop: string }) {
  const stamp = STAMPS.find((s) => s.stop === stop);
  return stamp ? <StampArt stamp={stamp} where="stop" /> : null;
}

const LEAN = [-9, 5, -4, 7, -6];

/** All five in the calendar's top corner, on a wide screen. */
export function CalendarStamps() {
  const inOrder = greeceTimeline.flatMap((item) => STAMPS.filter((s) => s.stop === item.id));
  return (
    <div className="gw-stamps" data-mark>
      {inOrder.map((stamp, i) => (
        <StampArt key={stamp.stop} stamp={stamp} where="top" style={{ "--i": i, "--lean": `${LEAN[i]}deg` } as CSSProperties} />
      ))}
    </div>
  );
}
