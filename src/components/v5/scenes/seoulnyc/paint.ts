import { SEOUL_NYC as S } from "@/lib/v5/seoulnyc";
import { DIAL, NORMS, PLATE, SCALE, YEARS } from "./layout";
import { pen } from "@/components/v4/desk/kit/pen";

export type Fonts = { display: string; mono: string };

const INK = "#1d1f23";
const GREY = "#55585e";
const STEEL = "#d3d5d6";

function make(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return [c, pen(c)];
}

/** A one-pixel stand-in, until the real print is painted (the warm-up skips images this small). */
export function blank(color: string) {
  const [c, g] = make(1, 1);
  g.fillStyle = color;
  g.fillRect(0, 0, 1, 1);
  return c;
}

/** A little brushed grain on a steel plate, drawn once so it stays the same on every paint. */
function brush(g: CanvasRenderingContext2D, w: number, h: number, seed: number) {
  let s = seed;
  for (let y = 0; y < h; y += 1) {
    s = (s * 1664525 + 1013904223) >>> 0;
    g.fillStyle = `rgba(255,255,255,${0.04 + (s / 4294967296) * 0.08})`;
    g.fillRect(0, y, w, 1);
  }
}

/** Shrinks a font until the text fits the width. */
function fit(g: CanvasRenderingContext2D, text: string, weight: number, size: number, family: string, width: number) {
  let px = size;
  g.font = `${weight} ${px}px ${family}`;
  while (g.measureText(text).width > width && px > 4) {
    px *= 0.94;
    g.font = `${weight} ${px}px ${family}`;
  }
  return px;
}

/* ---------------------------------------------------------------- the timeline plates */

export function plateSize(which: "seoul" | "nyc") {
  const [x0, x1] = which === "seoul" ? PLATE.seoul : PLATE.nyc;
  return { w: x1 - x0, h: PLATE.h };
}

/** Where a year falls on a plate's print, in cm from its left end. */
const scaleX = (year: number) => SCALE.from + ((year - YEARS.from) / (YEARS.to - YEARS.from)) * (SCALE.to - SCALE.from);

/** The print's rows, in cm down from its top edge (the top runs up the slope, away from the viewer). */
export const PLATE_ROWS = { nameA: 0.95, nameB: 1.6, axis: 2.55, years: 3.4 } as const;

/**
 * A city's plate: its name and the deck's title for its timeline at the left; then the years 1915 to 2030, each of
 * the deck's events on the rule (a dot for a year, a bar for a decade) with the deck's label for it above.
 */
export function paintPlate(which: "seoul" | "nyc", f: Fonts, ppc: number) {
  const { w, h } = plateSize(which);
  const [c, g] = make(w * ppc, h * ppc);
  g.scale(ppc, ppc);
  g.fillStyle = STEEL;
  g.fillRect(0, 0, w, h);
  g.save();
  g.scale(1 / ppc, 1 / ppc);
  brush(g, c.width, c.height, which === "seoul" ? 11 : 23);
  g.restore();
  // A screw at each end.
  for (const x of [0.42, w - 0.42]) {
    g.fillStyle = "#9b9fa4";
    g.beginPath();
    g.arc(x, h / 2, 0.16, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#6f7378";
    g.lineWidth = 0.03;
    g.beginPath();
    g.moveTo(x - 0.1, h / 2);
    g.lineTo(x + 0.1, h / 2);
    g.stroke();
  }
  const name = which === "seoul" ? "Seoul" : "New York City";
  const title = which === "seoul" ? "A timeline of conditional hospitality" : "A timeline of resentment";
  g.fillStyle = INK;
  g.textBaseline = "alphabetic";
  g.textAlign = "left";
  fit(g, name, 850, 1.2, f.display, 8.4);
  g.fillText(name, 0.85, 2.0);
  g.fillStyle = GREY;
  fit(g, title, 600, 0.3, f.mono, 8.6);
  g.fillText(title, 0.88, 2.75);

  const R = PLATE_ROWS;
  g.strokeStyle = INK;
  g.lineWidth = 0.035;
  g.beginPath();
  g.moveTo(scaleX(YEARS.from), R.axis);
  g.lineTo(scaleX(YEARS.to), R.axis);
  g.stroke();
  g.textAlign = "center";
  for (let y = 1920; y <= 2025; y += 5) {
    const x = scaleX(y);
    const major = y % 10 === 0;
    g.lineWidth = major ? 0.03 : 0.02;
    g.beginPath();
    g.moveTo(x, R.axis);
    g.lineTo(x, R.axis + (major ? 0.26 : 0.14));
    g.stroke();
    if (y % 20 === 0) {
      g.fillStyle = GREY;
      g.font = `600 0.3px ${f.mono}`;
      g.fillText(String(y), x, R.years);
    }
  }
  const events = which === "seoul" ? S.timelines.seoul : S.timelines.nyc;
  events.forEach((e, i) => {
    const x0 = scaleX(e.year);
    const x1 = e.decade ? scaleX(e.year + 10) : x0;
    const cx = (x0 + x1) / 2;
    g.fillStyle = INK;
    if (e.decade) {
      g.fillRect(x0, R.axis - 0.09, x1 - x0, 0.15);
    } else {
      g.beginPath();
      g.arc(x0, R.axis - 0.02, 0.11, 0, Math.PI * 2);
      g.fill();
    }
    // The deck's label, in two rows so neighbours never touch, and a hairline down to the rule: centred on a year,
    // set from the start of a decade.
    const y = i % 2 === 0 ? R.nameA : R.nameB;
    const ax = e.decade ? x0 + 0.04 : cx;
    g.textAlign = e.decade ? "left" : "center";
    g.fillStyle = INK;
    g.font = `750 0.34px ${f.display}`;
    g.fillText(e.short, ax, y);
    g.font = `600 0.24px ${f.mono}`;
    g.fillStyle = GREY;
    g.fillText(e.when, ax, y + 0.3);
    g.strokeStyle = "rgba(29,31,35,0.4)";
    g.lineWidth = 0.014;
    g.beginPath();
    g.moveTo(ax, y + 0.38);
    g.lineTo(ax, R.axis - 0.14);
    g.stroke();
  });
  return c;
}

/* ---------------------------------------------------------------- the norms' tiles */

/** One norm tile, as read from the front: the deck's word for its city, and the note under it. */
export function paintTile(word: string, note: string, f: Fonts, ppc: number) {
  const w = NORMS.len;
  const h = NORMS.depth;
  const [c, g] = make(w * ppc, h * ppc);
  g.scale(ppc, ppc);
  g.fillStyle = "#2c2f34";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#f4f1ea";
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  fit(g, word, 850, 1.05, f.display, w - 1.1);
  g.fillText(word, w / 2, h / 2 + 0.28);
  g.fillStyle = "rgba(244,241,234,0.72)";
  fit(g, note.toUpperCase(), 600, 0.34, f.mono, w - 1.4);
  g.fillText(note.toUpperCase(), w / 2, h / 2 + 0.98);
  return c;
}

/* ---------------------------------------------------------------- the curfew dial */

/** Angle on the dial for hour h: noon at the top, midnight at the bottom, clockwise. */
export const dialAngle = (h: number) => ((h - 12) / 24) * Math.PI * 2;

/** A 24-hour face: the curfew's seventeen hours in graphite, from 5 p.m. round through midnight to 10 a.m. */
export function paintDial(f: Fonts, ppc: number) {
  const R = DIAL.r;
  const size = R * 2;
  const [c, g] = make(size * ppc, size * ppc);
  g.scale(ppc, ppc);
  g.translate(R, R);
  g.fillStyle = "#f4f1e9";
  g.beginPath();
  g.arc(0, 0, R, 0, Math.PI * 2);
  g.fill();
  // Canvas angles run clockwise from +x; the dial's from the top.
  const toCanvas = (h: number) => dialAngle(h) - Math.PI / 2;
  const r0 = R * 0.62;
  const r1 = R * 0.86;
  g.fillStyle = "#2c2f34";
  g.beginPath();
  g.arc(0, 0, r1, toCanvas(S.curfew.fromHour), toCanvas(24 + S.curfew.toHour));
  g.arc(0, 0, r0, toCanvas(24 + S.curfew.toHour), toCanvas(S.curfew.fromHour), true);
  g.closePath();
  g.fill();
  // The open hours, 10 a.m. to 5 p.m., in the site's yellow.
  g.fillStyle = "#ffd21f";
  g.beginPath();
  g.arc(0, 0, r1, toCanvas(S.curfew.toHour), toCanvas(S.curfew.fromHour));
  g.arc(0, 0, r0, toCanvas(S.curfew.fromHour), toCanvas(S.curfew.toHour), true);
  g.closePath();
  g.fill();
  // Hour ticks round the rim, numbers every three hours.
  g.strokeStyle = INK;
  g.fillStyle = INK;
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let h = 0; h < 24; h++) {
    const a = toCanvas(h);
    const major = h % 3 === 0;
    g.lineWidth = major ? 0.07 : 0.04;
    g.beginPath();
    g.moveTo(Math.cos(a) * R * 0.88, Math.sin(a) * R * 0.88);
    g.lineTo(Math.cos(a) * R * (major ? 0.97 : 0.93), Math.sin(a) * R * (major ? 0.97 : 0.93));
    g.stroke();
  }
  g.font = `700 ${R * 0.085}px ${f.mono}`;
  for (let h = 0; h < 24; h += 3) {
    const a = toCanvas(h);
    g.fillStyle = "#f4f1e9";
    const r = (r0 + r1) / 2;
    const inCurfew = h >= S.curfew.fromHour || h < S.curfew.toHour;
    g.fillStyle = inCurfew ? "#f4f1e9" : INK;
    g.fillText(String(h).padStart(2, "0"), Math.cos(a) * r, Math.sin(a) * r);
  }
  // The two edges of the curfew, named.
  g.fillStyle = INK;
  g.font = `700 ${R * 0.075}px ${f.display}`;
  for (const [h, word] of [
    [S.curfew.fromHour, S.curfew.from],
    [S.curfew.toHour, S.curfew.to],
  ] as const) {
    const a = toCanvas(h);
    const r = r0 - R * 0.13;
    g.fillText(word, Math.cos(a) * r, Math.sin(a) * r);
  }
  g.font = `850 ${R * 0.12}px ${f.display}`;
  g.fillText("Curfew", 0, R * 0.2);
  g.fillStyle = GREY;
  g.font = `600 ${R * 0.06}px ${f.mono}`;
  g.fillText(`BUKCHON, ${S.curfew.year}`, 0, R * 0.34);
  return c;
}
