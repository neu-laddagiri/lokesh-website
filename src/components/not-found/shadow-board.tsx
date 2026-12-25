"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BOARD, mountBoard, type Thing } from "./board";

const THINGS: readonly Thing[] = [
  { id: "yellow", name: "Yellow card", x: 96, y: 122, w: 120, h: 164 },
  { id: "red", name: "Red card", x: 242, y: 104, w: 92, h: 128 },
  { id: "ball", name: "Tennis ball", x: 380, y: 104, w: 116, h: 116, round: true },
  { id: "ruler", name: "Steel ruler", x: 161, y: 270, w: 250, h: 38 },
  { id: "pencil", name: "Pencil", x: 478, y: 165, w: 16, h: 250 },
];

/** Where the board's pegs are: one through each card, two under the ruler and the ball, one clip for the pencil. */
const PEGS = [[96, 56], [242, 54], [336, 152], [424, 152], [62, 296], [260, 296], [478, 62]] as const;

const TICKS = Array.from({ length: 47 }, (_, i) => i);
/** The ruler's numerals, 1 to 9, as an engraver cuts them: single strokes in a box 4 wide and 7 high. */
const CUT = [
  "M.9 1.5 2.4 0v7",
  "M.1 1.9A2 1.9 0 1 1 3.5 3.3L.1 7H4",
  "M.2 1A2 1.7 0 1 1 2 3.3 2 1.85 0 1 1 .1 5.9",
  "M3 7V0L0 4.8h4.2",
  "M3.7 0H.7L.4 3.1A2 2.05 0 1 1 .1 5.9",
  "M3.2 0C1.3 1.2.1 2.9.1 4.9a1.95 2.05 0 1 0 3.9 0 1.95 2.05 0 0 0-3.8-.6",
  "M0 0h4L1.5 7",
  "M2 3.3A1.7 1.65 0 1 1 2 0a1.7 1.65 0 0 1 0 3.3A2 1.85 0 1 0 2 7a2 1.85 0 0 0 0-3.7",
  "M.9 7C2.8 5.8 4 4.1 4 2.1a1.95 2.05 0 1 0-3.9 0 1.95 2.05 0 0 0 3.8.6",
];

const DRAWN: Record<string, ReactNode> = {
  yellow: (
    <>
      <path d="M9 0h102a9 9 0 0 1 9 9v146a9 9 0 0 1-9 9H9a9 9 0 0 1-9-9V9a9 9 0 0 1 9-9Zm51 9a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z" fill="url(#nf4-y)" fillRule="evenodd" />
      <rect x="1" y="1" width="118" height="162" rx="8.4" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="1.4" />
    </>
  ),
  red: (
    <>
      <path d="M8 0h76a8 8 0 0 1 8 8v112a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8Zm38 8.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z" fill="url(#nf4-r)" fillRule="evenodd" />
      <rect x="1" y="1" width="90" height="126" rx="7.4" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="1.4" />
    </>
  ),
  ball: (
    <>
      <circle cx="58" cy="58" r="58" fill="url(#nf4-b)" />
      <path d="M12 22c24 14 32 52 8 80M104 94C80 80 72 42 96 14" fill="none" stroke="#f6f8e6" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  ruler: (
    <>
      <path d="M4 0h242a4 4 0 0 1 4 4v30a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V4a4 4 0 0 1 4-4Zm235 14a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z" fill="url(#nf4-s)" fillRule="evenodd" />
      <path d={TICKS.map((i) => `M${6 + i * 4.8} 37.5v-${i % 5 ? 6 : 11}`).join("")} stroke="#2b2e31" strokeWidth=".9" />
      {CUT.map((d, i) => (
        <path key={d} d={d} transform={`translate(${28 + i * 24} 12)`} fill="none" stroke="#2b2e31" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </>
  ),
  pencil: (
    <>
      <rect width="16" height="17" rx="4" fill="#dd8f8a" />
      <path d="M0 13h16v20H0z" fill="url(#nf4-s2)" />
      <path d="M0 18h16M0 23h16M0 28h16" stroke="#6f7478" strokeWidth="1.2" />
      <path d="M0 33h5v178l-2.5-5L0 211z" fill="#ffd84a" />
      <path d="M5 33h6v178l-3-5-3 5z" fill="#f2b800" />
      <path d="M11 33h5v178l-2.5-5-2.5 5z" fill="#c99300" />
      <path d="M0 211l2.5-5L5 211l3-5 3 5 2.5-5L16 211l-5.3 26H5.3z" fill="#e8cda4" />
      <path d="M5.3 237h5.4L8 250z" fill="#2a2a2a" />
    </>
  ),
};

/** The shape each thing leaves on the board, and its shadow. */
const SHAPE: Record<string, ReactNode> = {
  yellow: <rect width="120" height="164" rx="9" />,
  red: <rect width="92" height="128" rx="8" />,
  ball: <circle cx="58" cy="58" r="58" />,
  ruler: <rect width="250" height="38" rx="4" />,
  pencil: <path d="M4 0h8a4 4 0 0 1 4 4v207L8 250 0 211V4a4 4 0 0 1 4-4Z" />,
};

/**
 * A shadow board: the painted outlines that show where each tool hangs. The tools can be picked up, dropped and hung back
 * (board.ts); a tap or Enter knocks one off or hangs it back. The one outline with nothing on it is the page asked for.
 */
export function ShadowBoard() {
  const boardRef = useRef<HTMLDivElement>(null);
  const [off, setOff] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(
    () =>
      mountBoard(boardRef.current!, THINGS, (id, hung) =>
        setOff((was) => {
          if (was.has(id) !== hung) return was;
          const now = new Set(was);
          if (hung) now.delete(id);
          else now.add(id);
          return now;
        }),
      ),
    [],
  );

  return (
    <figure className="nf4-frame">
      <div ref={boardRef} className="nf4-board">
        <svg viewBox={`0 0 ${BOARD.width} ${BOARD.height}`} className="nf4-paint" aria-hidden="true">
          <defs>
            <linearGradient id="nf4-y" x1="0" y1="0" x2=".6" y2="1"><stop stopColor="#ffdf52" /><stop offset="1" stopColor="#f5c400" /></linearGradient>
            <linearGradient id="nf4-r" x1="0" y1="0" x2=".6" y2="1"><stop stopColor="#e0342a" /><stop offset="1" stopColor="#ad130d" /></linearGradient>
            <radialGradient id="nf4-b" cx=".36" cy=".3" r=".8"><stop stopColor="#eaf57e" /><stop offset=".55" stopColor="#c9df31" /><stop offset="1" stopColor="#8fa51b" /></radialGradient>
            <linearGradient id="nf4-s" x1="0" y1="0" x2="1" y2=".5"><stop stopColor="#dde0e2" /><stop offset=".45" stopColor="#b9bec2" /><stop offset=".6" stopColor="#ced2d5" /><stop offset="1" stopColor="#a7adb2" /></linearGradient>
            <linearGradient id="nf4-s2" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#eef0f1" /><stop offset="1" stopColor="#888e93" /></linearGradient>
          </defs>
          {THINGS.map((t) => (
            <g key={t.id} data-outline={t.id} className="nf4-outline" transform={`translate(${t.x - t.w / 2} ${t.y - t.h / 2})`}>
              {SHAPE[t.id]}
            </g>
          ))}
          <path d="M326 214h78l36 36v104a10 10 0 0 1-10 10H326a10 10 0 0 1-10-10V224a10 10 0 0 1 10-10Zm78 0v36h36" className="nf4-missing" />
          <text x="378" y="322" textAnchor="middle" className="nf4-q">
            ?
          </text>
          {PEGS.map(([x, y]) => (
            <circle key={`${x} ${y}`} cx={x} cy={y} r="4.5" className="nf4-peg" />
          ))}
        </svg>
        {THINGS.map((t) => (
          <button
            key={t.id}
            type="button"
            data-thing={t.id}
            className="nf4-thing"
            aria-label={`${t.name}, ${off.has(t.id) ? "on the floor. Hang it back" : "on its hook. Knock it off"}`}
            style={{ "--x": t.x - t.w / 2, "--y": t.y - t.h / 2, "--w": t.w, "--h": t.h } as CSSProperties}
          >
            <svg viewBox={`0 0 ${t.w} ${t.h}`} data-shade className="nf4-shade" aria-hidden="true">
              {SHAPE[t.id]}
            </svg>
            <svg viewBox={`0 0 ${t.w} ${t.h}`} className="nf4-body-of" aria-hidden="true">
              {DRAWN[t.id]}
            </svg>
          </button>
        ))}
      </div>
      <figcaption className="nf4-caption">
        <span>
          {THINGS.length - off.size} of {THINGS.length} in place
        </span>
        <span>Pick one up. Its outline is where it goes back.</span>
      </figcaption>
    </figure>
  );
}
