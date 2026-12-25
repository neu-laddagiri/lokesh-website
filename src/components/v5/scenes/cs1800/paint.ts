import { CS1800 } from "@/lib/v5/cs1800";
import { BOARD, CURVES, DOMINO, GROWTH, HOOPS, HOOP, PEGS, RACK, TITLE, TRUTH_HEAD, nX } from "./layout";
import { pen } from "@/components/v4/desk/kit/pen";

export type Fonts = { display: string; mono: string };

/* ---------------------------------------------------------------- the board: birch, with its layout etched in */

/** Pale birch: the desk's light and tone mapping warm it, so the print starts cooler than it reads. */
const BIRCH = "#e2d5b8";
const ETCH = "rgba(78, 46, 20, 0.86)";
const BURN = "rgba(120, 72, 32, 0.4)";

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** A canvas the size the board's print will be (its texture's storage is allocated once, at that size). */
export function boardCanvas(ppc: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(BOARD.w * ppc);
  c.height = Math.round(BOARD.d * ppc);
  return c;
}

/**
 * The board's top, as a laser-etched birch sheet seen from above (the canvas's top edge is the board's back), at ppc
 * pixels per centimetre: a faint grain along its length, each topic's name under its peg, a heading for each part of
 * the board, the n rail's ticks, the two rings' letters, and the title. Without fonts yet, the wood and the marks.
 */
export function paintBoard(c: HTMLCanvasElement, f: Fonts | null, ppc: number) {
  const g = pen(c);
  g.setTransform(ppc, 0, 0, ppc, (BOARD.w / 2) * ppc, (BOARD.d / 2) * ppc);
  g.fillStyle = BIRCH;
  g.fillRect(-BOARD.w / 2, -BOARD.d / 2, BOARD.w, BOARD.d);

  // Grain: long, faint, slightly wavy streaks along x; a few darker flecks.
  const rnd = seeded(1800);
  for (let k = 0; k < 150; k++) {
    const z = -BOARD.d / 2 + rnd() * BOARD.d;
    const dark = rnd() < 0.5;
    g.strokeStyle = dark ? `rgba(150, 110, 60, ${0.04 + rnd() * 0.06})` : `rgba(255, 246, 225, ${0.05 + rnd() * 0.08})`;
    g.lineWidth = 0.03 + rnd() * 0.12;
    g.beginPath();
    const amp = 0.05 + rnd() * 0.25;
    const ph = rnd() * 6.28;
    const wl = 9 + rnd() * 20;
    for (let x = -BOARD.w / 2; x <= BOARD.w / 2; x += 1.5) {
      const y = z + Math.sin(x / wl + ph) * amp;
      if (x === -BOARD.w / 2) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  for (let k = 0; k < 40; k++) {
    g.fillStyle = `rgba(140, 96, 50, ${0.08 + rnd() * 0.1})`;
    const x = -BOARD.w / 2 + rnd() * BOARD.w;
    const z = -BOARD.d / 2 + rnd() * BOARD.d;
    g.beginPath();
    g.ellipse(x, z, 0.25 + rnd() * 0.5, 0.04 + rnd() * 0.05, 0, 0, Math.PI * 2);
    g.fill();
  }

  const rule = (x0: number, z0: number, x1: number, z1: number, w = 0.05) => {
    g.strokeStyle = ETCH;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x0, z0);
    g.lineTo(x1, z1);
    g.stroke();
  };
  // Registration marks at the corners, as on a cut sheet.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * (BOARD.w / 2 - 1.6);
      const z = sz * (BOARD.d / 2 - 1.6);
      rule(x - 0.5, z, x + 0.5, z, 0.04);
      rule(x, z - 0.5, x, z + 0.5, 0.04);
    }
  }
  if (!f) return c;

  const etch = (text: string, x: number, z: number, size: number, weight = 600, align: CanvasTextAlign = "center", font = f.display) => {
    g.font = `${weight} ${size}px ${font}`;
    g.textAlign = align;
    g.textBaseline = "alphabetic";
    g.shadowColor = BURN;
    g.shadowBlur = 0.06 * ppc;
    g.fillStyle = ETCH;
    g.fillText(text, x, z);
    g.shadowBlur = 0;
  };

  // Each topic's name below and right of its peg (clear of the bands, which run along the grid's lines), and a ring
  // round the peg's hole.
  PEGS.forEach(([x, z], i) => {
    const lines = CS1800.topics[i].lines;
    lines.forEach((line, k) => etch(line, x + 0.95, z + 1.6 + k * 0.72, 0.6, 600, "left"));
    g.strokeStyle = "rgba(78, 46, 20, 0.35)";
    g.lineWidth = 0.04;
    g.beginPath();
    g.arc(x, z, 0.72, 0, Math.PI * 2);
    g.stroke();
  });

  // Headings: a topic number, then what this part of the board works.
  const heading = (num: string, text: string, x: number, z: number, align: CanvasTextAlign = "left") => {
    g.font = `700 0.62px ${f.mono}`;
    const nw = g.measureText(num).width;
    g.font = `650 0.66px ${f.display}`;
    const tw = g.measureText(text).width;
    const total = nw + 0.45 + tw;
    const left = align === "left" ? x : align === "center" ? x - total / 2 : x - total;
    etch(num, left, z, 0.62, 700, "left", f.mono);
    etch(text, left + nw + 0.45, z, 0.66, 650, "left");
  };
  heading("1", "Logic: a truth table", RACK.x, RACK.z + 6.4, "center");
  heading("3  4", "Sets and counting", (HOOPS[0][0] + HOOPS[1][0]) / 2, HOOPS[0][1] + HOOP.R + 1.9, "center");
  heading("6", "Induction", dominoX0Mid(), DOMINO.z + DOMINO.w / 2 + 2.4, "center");
  heading("9", "Asymptotic complexity", nX(5.5), GROWTH.rail.z + 3.6, "center");

  // The rings' letters, outside each ring at the top.
  etch("A", HOOPS[0][0] - HOOP.R * 0.78, HOOPS[0][1] - HOOP.R * 0.78, 1.0, 700);
  etch("B", HOOPS[1][0] + HOOP.R * 0.78, HOOPS[1][1] - HOOP.R * 0.78, 1.0, 700);

  // The n rail: a tick and a number at each n, and the axis's name.
  const tz = GROWTH.rail.z + 0.9;
  for (let n = 1; n <= GROWTH.nMax; n++) {
    rule(nX(n), tz, nX(n), tz + (n % 5 === 0 ? 0.55 : 0.35), 0.05);
    etch(String(n), nX(n), tz + 1.2, 0.5, 600, "center", f.mono);
  }
  etch("n", nX(GROWTH.nMax) + 1.5, tz + 1.2, 0.62, 700, "center", f.mono);
  // Where each wire leaves the board: its name, small, behind its ferrule.
  for (const c of CURVES) etch(c.label, GROWTH.x0 - 1.0, c.z + 0.2, 0.42, 600, "right", f.mono);

  // The title block, front centre.
  const [tx, tz2] = TITLE;
  etch(CS1800.code, tx, tz2, 1.9, 800);
  etch(CS1800.title, tx, tz2 + 1.45, 0.9, 650);
  rule(tx - 6.5, tz2 + 2.25, tx + 6.5, tz2 + 2.25, 0.04);
  etch(`${CS1800.term}  ·  nine topics, banded 1 to 9 in the syllabus’s order`, tx, tz2 + 3.1, 0.5, 550, "center", f.mono);
  return c;
}

function dominoX0Mid() {
  return DOMINO.x0 + ((DOMINO.n - 1) * DOMINO.pitch) / 2 + 1.5;
}

/* ---------------------------------------------------------------- the small prints: caps, tiles, dominoes */

export const ATLAS = 1024;
const CELL = 128;

/** A cell of the atlas in pixels: x, y, w, h. */
export type Cell = readonly [number, number, number, number];
export const capCell = (i: number): Cell => (i < 8 ? [i * CELL, 0, CELL, CELL] : [0, CELL, CELL, CELL]);
export const truthCell = (v: boolean): Cell => [(v ? 1 : 2) * CELL, CELL, CELL, CELL];
export const headCell = (c: number): Cell => [(3 + c) * CELL, CELL, CELL, CELL];
export const dominoCell = (i: number): Cell => [i * CELL, 2 * CELL, CELL, 2 * CELL];

/** Every cell is ink on white: the material that wears a print tints it to the face's own colour (or to yellow). */
const INK = "#1b1b1c";

/** An arrow from x0 to x1 at height y, drawn (the display face has no arrow glyph). */
function arrow(g: CanvasRenderingContext2D, x0: number, x1: number, y: number, w: number) {
  g.strokeStyle = INK;
  g.fillStyle = INK;
  g.lineWidth = w;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(x0, y);
  g.lineTo(x1 - w * 1.2, y);
  g.stroke();
  g.beginPath();
  g.moveTo(x1, y);
  g.lineTo(x1 - w * 3.2, y - w * 2.2);
  g.lineTo(x1 - w * 3.2, y + w * 2.2);
  g.closePath();
  g.fill();
}

/** The atlas's canvas, blank white at its full size (its texture's storage is allocated once). */
export function atlasCanvas() {
  const c = document.createElement("canvas");
  c.width = ATLAS;
  c.height = ATLAS;
  const g = pen(c);
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, ATLAS, ATLAS);
  return c;
}

/** Every small print in one canvas: the nine cap numbers, T and F, the four column heads, the seven domino numbers. */
export function paintAtlas(c: HTMLCanvasElement, f: Fonts) {
  const g = pen(c);
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, ATLAS, ATLAS);
  g.textAlign = "center";
  g.textBaseline = "middle";

  g.fillStyle = INK;
  for (let i = 0; i < PEGS.length; i++) {
    const [x, y, w, h] = capCell(i);
    g.font = `800 ${Math.round(h * 0.62)}px ${f.display}`;
    g.fillText(String(i + 1), x + w / 2, y + h * 0.54);
  }
  for (const v of [true, false]) {
    const [x, y, w, h] = truthCell(v);
    g.font = `800 ${Math.round(h * 0.66)}px ${f.display}`;
    g.fillText(v ? "T" : "F", x + w / 2, y + h * 0.53);
  }
  TRUTH_HEAD.forEach((head, col) => {
    const [x, y, w, h] = headCell(col);
    const mid = y + h * 0.53;
    if (col < 2) {
      g.font = `italic 700 ${Math.round(h * 0.56)}px ${f.display}`;
      g.fillText(head, x + w / 2, y + h * 0.47);
      return;
    }
    // "p → q" and "¬q → ¬p": letters either side of a drawn arrow.
    const [left, right] = head.split(" → ");
    const size = Math.round(h * (col === 2 ? 0.34 : 0.27));
    g.font = `italic 700 ${size}px ${f.display}`;
    const lw = g.measureText(left).width;
    const rw = g.measureText(right).width;
    const aw = h * 0.26;
    const gap = h * 0.05;
    const total = lw + gap + aw + gap + rw;
    let cx = x + (w - total) / 2;
    g.textAlign = "left";
    g.fillText(left, cx, mid - h * 0.03);
    cx += lw + gap;
    arrow(g, cx, cx + aw, mid, h * 0.025);
    cx += aw + gap;
    g.fillText(right, cx, mid - h * 0.03);
    g.textAlign = "center";
  });
  for (let i = 0; i < DOMINO.n; i++) {
    const [x, y, w, h] = dominoCell(i);
    g.fillStyle = INK;
    g.font = `800 ${Math.round(w * 0.62)}px ${f.display}`;
    g.fillText(String(i + 1), x + w / 2, y + h * 0.36);
    // A rule across the middle, as on a domino.
    g.fillRect(x + w * 0.2, y + h * 0.62, w * 0.6, Math.max(2, h * 0.012));
  }
  return c;
}
