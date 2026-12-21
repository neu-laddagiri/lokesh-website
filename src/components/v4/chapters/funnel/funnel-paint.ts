/**
 * Canvas painters for the funnel's printed surfaces: the steel rule's graduations, the score strip,
 * and the peg board's engraving. Everything printed is either true (a ruler's centimetres, the test
 * numbers 1 to 9) or plainly decorative (rules, ticks, grain). No scores, names, or weights.
 */

import type { DeskFonts } from "../../desk/paint";
import { CANDIDATES, LAUNCH, TESTS } from "./funnel-data";
import { BOARD_D, BOARD_W, DIMS, ROW_PITCH, holeLocal, pocketLocal } from "./funnel-layout";

function make(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  const g = c.getContext("2d")!;
  g.textBaseline = "alphabetic";
  return [c, g] as const;
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function grain(g: CanvasRenderingContext2D, w: number, h: number, amount: number, seed: number) {
  const r = rng(seed);
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * amount;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
}

function spaced(g: CanvasRenderingContext2D, text: string, x: number, y: number, tracking: number) {
  let cx = x;
  for (const ch of text) {
    g.fillText(ch, cx, y);
    cx += g.measureText(ch).width + tracking;
  }
  return cx;
}

/** The 45 cm steel rule's top face, 80 px per cm: brushed steel, millimetres on both edges. */
export function paintRule(f: DeskFonts) {
  const PX = 80;
  const { length, width } = DIMS.rule;
  const [c, g] = make(length * PX, width * PX);
  const grd = g.createLinearGradient(0, 0, 0, c.height);
  grd.addColorStop(0, "#c3c7cc");
  grd.addColorStop(0.45, "#aeb3b9");
  grd.addColorStop(1, "#bfc3c8");
  g.fillStyle = grd;
  g.fillRect(0, 0, c.width, c.height);
  // Brushing runs along the rule.
  const r = rng(45);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.055)";
    g.fillRect(r() * c.width * 0.2, r() * c.height, c.width * (0.3 + r() * 0.8), 1.2);
  }
  const ink = "#16181b";
  g.fillStyle = ink;
  const x0 = 0.5 * PX;
  // Top edge: millimetres, with numbers every centimetre.
  for (let mm = 0; mm <= (length - 1) * 10; mm++) {
    const x = x0 + mm * (PX / 10);
    const len = mm % 10 === 0 ? 0.62 : mm % 5 === 0 ? 0.42 : 0.26;
    g.fillRect(x - 2, 0, 4, len * PX);
  }
  g.font = `700 ${0.5 * PX}px ${f.mono}`;
  g.textAlign = "center";
  for (let cm = 1; cm < length; cm++) g.fillText(String(cm), x0 + cm * PX, 1.16 * PX);
  // Bottom edge: half centimetres, unnumbered (the leading edge that does the pushing).
  for (let mm = 0; mm <= (length - 1) * 10; mm += 5) {
    const x = x0 + mm * (PX / 10);
    const len = mm % 10 === 0 ? 0.4 : 0.24;
    g.fillRect(x - 2, c.height - len * PX, 4, len * PX);
  }
  g.textAlign = "left";
  g.font = `600 ${0.3 * PX}px ${f.mono}`;
  g.fillStyle = "rgba(22,24,27,0.75)";
  spaced(g, "STAINLESS  45 CM", 2.2 * PX, 2.55 * PX, 6);
  return c;
}

/**
 * The score strip, 60 px per cm: black card printed in pale ink. A scale bar with no numbers: a band
 * that runs from light (higher) to dark (lower), a ring where each candidate stands, ticks between.
 */
export function paintStrip(f: DeskFonts) {
  const PX = 60;
  const { length, width } = DIMS.strip;
  const [c, g] = make(length * PX, width * PX);
  g.fillStyle = "#161617";
  g.fillRect(0, 0, c.width, c.height);
  grain(g, c.width, c.height, 9, 13);
  const ink = "#efe9dc";
  const cx = c.width / 2;
  const cy = c.height / 2;
  // Border rules.
  g.fillStyle = ink;
  g.fillRect(0.3 * PX, 0.18 * PX, c.width - 0.6 * PX, 3);
  g.fillRect(0.3 * PX, c.height - 0.18 * PX - 3, c.width - 0.6 * PX, 3);
  // The scale band along the top: dark to light, left to right.
  const band = g.createLinearGradient(0.6 * PX, 0, c.width - 0.6 * PX, 0);
  band.addColorStop(0, "#f4efe4");
  band.addColorStop(1, "#3a3936");
  g.fillStyle = band;
  g.fillRect(0.6 * PX, 0.3 * PX, c.width - 1.2 * PX, 0.22 * PX);
  // A place ring under each candidate, and ticks halfway between.
  g.strokeStyle = "rgba(239,233,220,0.5)";
  g.lineWidth = 3;
  for (let k = 0; k < CANDIDATES; k++) {
    const x = cx + (k - (CANDIDATES - 1) / 2) * ROW_PITCH * PX;
    g.beginPath();
    g.arc(x, cy, (DIMS.token.r + 0.14) * PX, 0, Math.PI * 2);
    g.stroke();
    if (k < CANDIDATES - 1) {
      g.fillStyle = ink;
      g.fillRect(x + (ROW_PITCH / 2) * PX - 1.5, cy - 0.32 * PX, 3, 0.64 * PX);
    }
  }
  // Arrowheads at the ends of the band: higher is to the left.
  g.fillStyle = ink;
  const ay = 0.4 * PX;
  g.beginPath();
  g.moveTo(0.3 * PX, ay);
  g.lineTo(0.6 * PX, ay - 0.16 * PX);
  g.lineTo(0.6 * PX, ay + 0.16 * PX);
  g.fill();
  g.font = `600 ${0.24 * PX}px ${f.mono}`;
  g.fillStyle = "rgba(239,233,220,0.75)";
  spaced(g, "SCORE", 0.62 * PX, c.height - 0.3 * PX, 3);
  return c;
}

/** Walnut, as a canvas: long grain along x. */
function walnut(g: CanvasRenderingContext2D, w: number, h: number, seed: number, base = "#5b3f2c") {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  const r = rng(seed);
  for (let i = 0; i < 420; i++) {
    const y = r() * h;
    const thick = 1 + r() * 5;
    g.fillStyle = r() > 0.55 ? `rgba(30,18,10,${0.1 + r() * 0.16})` : `rgba(150,105,70,${0.06 + r() * 0.1})`;
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= w; x += w / 12) g.lineTo(x, y + Math.sin(x / (80 + r() * 160) + r() * 6) * (3 + r() * 6));
    g.lineTo(w, y + thick);
    for (let x = w; x >= 0; x -= w / 12) g.lineTo(x, y + thick + Math.sin(x / 120) * 2);
    g.closePath();
    g.fill();
  }
  grain(g, w, h, 10, seed + 1);
}

/**
 * The peg board's top plate, 60 px per cm: walnut with the test numbers engraved over each column,
 * a ring engraved round each hole, and a rule under the header.
 */
export function paintBoard(f: DeskFonts) {
  const PX = 60;
  const [c, g] = make(BOARD_W * PX, BOARD_D * PX);
  walnut(g, c.width, c.height, 77);
  const toPx = (x: number, z: number) => [(x + BOARD_W / 2) * PX, (z + BOARD_D / 2) * PX] as const;
  const engrave = "rgba(244,236,220,0.86)";
  g.fillStyle = engrave;
  g.strokeStyle = engrave;
  g.textAlign = "center";
  g.font = `700 ${0.78 * PX}px ${f.mono}`;
  for (let t = 0; t < TESTS; t++) {
    const [x] = toPx(...holeLocal(0, t));
    g.fillText(String(t + 1), x, DIMS.board.head * PX * 0.66);
  }
  g.font = `600 ${0.36 * PX}px ${f.mono}`;
  const [px] = toPx(...pocketLocal(0));
  g.fillText("TEST", px, DIMS.board.head * PX * 0.6);
  g.textAlign = "left";
  // A rule under the header, and a ring round every hole and pocket.
  g.fillRect(0.5 * PX, DIMS.board.head * PX - 0.2 * PX, c.width - PX, 3);
  g.lineWidth = 2.5;
  for (let s = 0; s < LAUNCH; s++) {
    for (let t = 0; t < TESTS; t++) {
      const [x, y] = toPx(...holeLocal(s, t));
      g.beginPath();
      g.arc(x, y, (DIMS.board.holeR + 0.2) * PX, 0, Math.PI * 2);
      g.stroke();
    }
    const [x, y] = toPx(...pocketLocal(s));
    g.beginPath();
    g.arc(x, y, (DIMS.board.pocketR + 0.16) * PX, 0, Math.PI * 2);
    g.stroke();
  }
  return c;
}

/** Plain walnut for the board's base (seen at the bottom of the pockets and holes). */
export function paintWalnut() {
  const [c, g] = make(512, 512);
  walnut(g, c.width, c.height, 91, "#4a3222");
  return c;
}
