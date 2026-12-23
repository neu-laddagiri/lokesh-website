import { MALAYSIA, SERIES } from "@/lib/v5/malaysia";
import { END, N, PCT, PLINTH, RAIL, TAPE, TAPE_H, TAPE_W, ZERO, gdpV, yearX } from "./layout";
import { pen } from "@/components/v4/desk/kit/pen";

export type Fonts = { display: string; mono: string };

/*
 * The model's prints, painted in centimetres (the canvas is scaled to `ppc` pixels a centimetre). The tape's canvas
 * runs up the slope from bottom to top (its top edge is the tape's back edge); the boards' canvases are their front
 * faces, top up.
 */

function sheet(w: number, h: number, ppc: number, alpha = false) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * ppc));
  c.height = Math.max(1, Math.round(h * ppc));
  const g = pen(c, { alpha });
  g.scale(c.width / w, c.height / h);
  return { c, g };
}

/** A seeded random, so the grain is the same on every visit. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const INK = "#232428";
const BURN = "#5a3b21";

const tx = (x: number) => x - TAPE.x0;
const ty = (v: number) => TAPE_H - v;

/** The tape under the pen: the year axis, GDP gridlines in dollars, the title and the source. The line is the ink. */
export function paintTape(f: Fonts, ppc: number) {
  const { c, g } = sheet(TAPE_W, TAPE_H, ppc);
  g.fillStyle = "#f4f1e8";
  g.fillRect(0, 0, TAPE_W, TAPE_H);
  const left = tx(yearX(0)) - 0.5;
  const right = tx(yearX(N - 1)) + 0.5;

  // Gridlines every $5,000, labelled in the margin left of 2000.
  g.textBaseline = "middle";
  for (let k = 20000; k <= 35000; k += 5000) {
    const y = ty(gdpV(k));
    g.strokeStyle = "rgba(35, 36, 40, 0.2)";
    g.lineWidth = 0.018;
    g.setLineDash([0.12, 0.1]);
    g.beginPath();
    g.moveTo(left, y);
    g.lineTo(right, y);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = "rgba(35, 36, 40, 0.66)";
    g.font = `500 0.22px ${f.mono}`;
    g.textAlign = "right";
    g.fillText(k.toLocaleString("en-US"), left - 0.06, y);
  }

  // The year axis: a rule, a tick a year, every year named.
  const axis = ty(0.86);
  g.strokeStyle = "rgba(35, 36, 40, 0.55)";
  g.lineWidth = 0.025;
  g.beginPath();
  g.moveTo(left, axis);
  g.lineTo(right, axis);
  g.stroke();
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  for (let i = 0; i < N; i++) {
    const x = tx(yearX(i));
    g.beginPath();
    g.moveTo(x, axis);
    g.lineTo(x, axis + 0.16);
    g.stroke();
    g.fillStyle = INK;
    g.font = `650 0.4px ${f.mono}`;
    g.fillText(String(2000 + i), x, ty(0.2));
  }

  // Title and source along the back edge, clear of the line (which runs low on the left and high on the right).
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillStyle = INK;
  g.font = `750 0.36px ${f.display}`;
  g.fillText("GDP per capita, constant prices, PPP dollars", tx(yearX(0)), ty(5.08));
  g.fillStyle = "rgba(35, 36, 40, 0.68)";
  g.font = `500 0.24px ${f.mono}`;
  g.fillText(`${MALAYSIA.source}. Read off the poster's chart.`, tx(yearX(11)), ty(5.08));
  return c;
}

/** The line the pen draws, on a clear sheet the size of the tape: the scene shows it up to the pen. */
export function paintInk(ppc: number) {
  const { c, g } = sheet(TAPE_W, TAPE_H, ppc, true);
  g.clearRect(0, 0, TAPE_W, TAPE_H);
  g.strokeStyle = INK;
  g.fillStyle = INK;
  // A broad felt tip: the line has to read from across the desk, where the tape is seen at a slant.
  g.lineWidth = 0.15;
  g.lineJoin = "round";
  g.lineCap = "round";
  g.beginPath();
  for (let i = 0; i < N; i++) {
    const x = tx(yearX(i));
    const y = ty(gdpV(SERIES.gdp[i]));
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  for (let i = 0; i < N; i++) {
    g.beginPath();
    g.arc(tx(yearX(i)), ty(gdpV(SERIES.gdp[i])), 0.15, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

/** Height on an end board's face (cm from its top edge) for a height above the desk. */
const by = (y: number) => END.h - (y - PLINTH.t);

/**
 * An end board's face: birch, its grain running up the board, and the percent-of-GDP scale engraved along its inner
 * edge (up from the rail's top for saving and investment, down from its underside for the deficit). The left board
 * names the country; the right one the data.
 */
export function paintScale(f: Fonts, ppc: number, side: "L" | "R") {
  const w = END.w;
  const h = END.h;
  const { c, g } = sheet(w, h, ppc);
  g.fillStyle = side === "L" ? "#e5cfa3" : "#e6d0a4";
  g.fillRect(0, 0, w, h);
  const rnd = seeded(side === "L" ? 11 : 23);
  for (let k = 0; k < 46; k++) {
    const x = rnd() * w;
    g.strokeStyle = `rgba(150, 110, 60, ${0.04 + rnd() * 0.08})`;
    g.lineWidth = 0.02 + rnd() * 0.05;
    g.beginPath();
    g.moveTo(x, 0);
    const wob = (rnd() - 0.5) * 0.25;
    g.bezierCurveTo(x + wob, h * 0.33, x - wob, h * 0.66, x + wob * 0.5, h);
    g.stroke();
  }

  const inner = side === "L" ? w : 0;
  const dir = side === "L" ? -1 : 1;
  g.strokeStyle = BURN;
  g.fillStyle = BURN;
  g.lineCap = "butt";
  const tick = (y: number, len: number, width: number) => {
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(inner, y);
    g.lineTo(inner + dir * len, y);
    g.stroke();
  };
  for (let p = 0; p <= 40; p++) {
    const major = p % 10 === 0;
    tick(by(ZERO + p * PCT), major ? 0.95 : p % 5 === 0 ? 0.62 : 0.34, major ? 0.05 : 0.03);
  }
  for (let p = 1; p <= 6; p++) tick(by(RAIL.bottom - p * PCT), p % 5 === 0 ? 0.62 : 0.34, 0.03);

  g.textBaseline = "middle";
  g.textAlign = side === "L" ? "right" : "left";
  g.font = `700 0.5px ${f.mono}`;
  const at = inner + dir * 1.12;
  for (const p of [10, 20, 30, 40]) g.fillText(String(p), at, by(ZERO + p * PCT));
  g.fillText("0", at, by(ZERO) - 0.12);
  g.font = `700 0.42px ${f.mono}`;
  g.fillText("\u22125", at, by(RAIL.bottom - 5 * PCT));

  // Words up the outer edge.
  const vertical = (text: string, x: number, y: number, font: string) => {
    g.save();
    g.translate(x, y);
    g.rotate(-Math.PI / 2);
    g.textAlign = "left";
    g.font = font;
    g.fillText(text, 0, 0);
    g.restore();
  };
  const outer = side === "L" ? 0.72 : w - 0.72;
  if (side === "L") {
    vertical("MALAYSIA", outer, by(ZERO + 23 * PCT), `850 0.78px ${f.display}`);
    vertical("% OF GDP", outer, by(ZERO + 3 * PCT), `700 0.44px ${f.mono}`);
  } else {
    vertical("IMF WEO, APRIL 2025", outer, by(ZERO + 3 * PCT), `700 0.4px ${f.mono}`);
    vertical("2000 TO 2026", outer, by(ZERO + 27 * PCT), `700 0.4px ${f.mono}`);
  }
  return c;
}
