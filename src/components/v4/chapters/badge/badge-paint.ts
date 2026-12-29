/**
 * Printed surfaces for "The badge": the application tickets (plain and
 * stamped INTERVIEW), the stamp's wooden top, the lanyard, the role ID
 * cards, and a steel rule of any length. Canvases are drawn at a fixed
 * number of pixels per centimetre so print scales with the object.
 *
 * Everything printed is true (from badge-data.ts) or plainly decorative:
 * borders, barcodes, perforations, weave. The tickets carry no company,
 * role, or number, because the site has none of that per application.
 */
import { fitText } from "../../desk/kit/text-fit";
import { grain } from "../../desk/kit/grain";
import { pen } from "@/components/v4/desk/kit/pen";

import type { Role, Step } from "./badge-data";

export type Fonts = { display: string; mono: string };

export const INK = "#161616";
export const YELLOW = "#ffcc00";
const PAPER = "#f4f0e5";

function make(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  const g = pen(c);
  g.textBaseline = "alphabetic";
  return [c, g] as const;
}

/** Deterministic noise, so textures look the same on every visit. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}


function barcode(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, unit = 3) {
  const r = rng(seed);
  let cx = x;
  while (cx < x + w) {
    const bar = unit * (1 + Math.floor(r() * 3));
    const gap = unit * (1 + Math.floor(r() * 2));
    if (cx + bar > x + w) break;
    g.fillRect(cx, y, bar, h);
    cx += bar + gap;
  }
}

/** Letter-spaced text. Returns the x where it ends. */
function spaced(g: CanvasRenderingContext2D, text: string, x: number, y: number, tracking: number) {
  let cx = x;
  for (const ch of text) {
    g.fillText(ch, cx, y);
    cx += g.measureText(ch).width + tracking;
  }
  return cx;
}

function spacedWidth(g: CanvasRenderingContext2D, text: string, tracking: number) {
  let w = 0;
  for (const ch of text) w += g.measureText(ch).width + tracking;
  return w - tracking;
}

/** Use the condensed cut of the display face where the browser allows it. */
function condensed(g: CanvasRenderingContext2D, on: boolean) {
  const ctx = g as CanvasRenderingContext2D & { fontStretch?: string };
  if ("fontStretch" in ctx) ctx.fontStretch = on ? "extra-condensed" : "normal";
}

/** Shrink a font until text fits a width. */
function fit(g: CanvasRenderingContext2D, text: string, font: (px: number) => string, start: number, maxW: number) {
  return fitText(g, text, (px) => (g.font = font(px)), start, maxW);
}

/** Word-wrap into at most `maxLines` lines; returns the lines. */
function wrap(g: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number) {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1]}...`;
    return kept;
  }
  return lines;
}

/* ---------- application ticket: 2.5 x 5 cm, 120 px per cm ---------- */

export const SLIP_W = 2.5;
export const SLIP_H = 5;
const SLIP_PX = 120;

function slipBase(f: Fonts, year: number, seed: number) {
  const [c, g] = make(SLIP_W * SLIP_PX, SLIP_H * SLIP_PX);
  const W = c.width;
  const H = c.height;
  g.fillStyle = PAPER;
  g.fillRect(0, 0, W, H);
  grain(g, W, H, 10, seed);

  // Printed frame: its left rule is what shows of each ticket in a tray.
  g.strokeStyle = "rgba(22,22,22,0.82)";
  g.lineWidth = 4;
  g.strokeRect(9, 9, W - 18, H - 18);

  // Header band.
  g.fillStyle = INK;
  g.fillRect(9, 9, W - 18, 112);
  g.fillStyle = PAPER;
  g.font = `600 44px ${f.mono}`;
  const t = "CO-OP";
  spaced(g, t, (W - spacedWidth(g, t, 9)) / 2, 82, 9);

  g.fillStyle = "#4d4a42";
  g.font = `600 27px ${f.mono}`;
  const yr = `FALL ${year}`;
  spaced(g, yr, (W - spacedWidth(g, yr, 5)) / 2, 170, 5);

  // Perforation across the stub.
  g.fillStyle = "rgba(60,55,45,0.32)";
  for (let x = 22; x < W - 16; x += 19) {
    g.beginPath();
    g.arc(x, 206, 4.2, 0, Math.PI * 2);
    g.fill();
  }

  // Blank form lines: the site keeps no company or role per application.
  g.strokeStyle = "rgba(40,36,30,0.34)";
  g.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const y = 290 + i * 56;
    g.beginPath();
    g.moveTo(30, y);
    g.lineTo(W - 30, y);
    g.stroke();
  }

  g.fillStyle = INK;
  barcode(g, 30, 508, W - 60, 56, seed + 3, 4);
  return [c, g] as const;
}

export function paintSlip(f: Fonts, year: number) {
  return slipBase(f, year, 7)[0];
}

/** A ticket stamped INTERVIEW: a yellow ink block, a little crooked, ink skipping at the edges. */
export function paintSlipStamped(f: Fonts, year: number, seed: number) {
  const [c, g] = slipBase(f, year, 11 + seed);
  const r = rng(seed * 977 + 5);

  const [sc, s] = make(250, 470);
  s.fillStyle = YELLOW;
  s.beginPath();
  s.roundRect(6, 6, 238, 458, 18);
  s.fill();
  s.strokeStyle = INK;
  s.lineWidth = 5;
  s.beginPath();
  s.roundRect(20, 20, 210, 430, 12);
  s.stroke();
  s.save();
  s.translate(125, 235);
  s.rotate(-Math.PI / 2);
  s.fillStyle = INK;
  condensed(s, true);
  fit(s, "INTERVIEW", (px) => `900 ${px}px ${f.display}`, 150, 380);
  s.textAlign = "center";
  s.fillText("INTERVIEW", 0, 40);
  condensed(s, false);
  s.restore();
  // Rubber never inks evenly.
  s.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 700; i++) {
    s.globalAlpha = 0.2 + r() * 0.7;
    s.beginPath();
    s.arc(r() * 250, r() * 470, 0.6 + r() * 2.4, 0, Math.PI * 2);
    s.fill();
  }
  s.globalAlpha = 1;
  s.globalCompositeOperation = "source-over";

  g.save();
  g.translate(150 + (r() - 0.5) * 12, 368 + (r() - 0.5) * 16);
  g.rotate((r() - 0.5) * 0.16);
  g.globalAlpha = 0.93;
  g.drawImage(sc, -125, -235);
  g.restore();
  return c;
}

/* ---------- the rubber stamp's wooden top: 2.4 x 4.4 cm, 100 px per cm ---------- */

export function paintStampTop(f: Fonts) {
  const [c, g] = make(240, 440);
  g.fillStyle = "#c79e69";
  g.fillRect(0, 0, c.width, c.height);
  const r = rng(77);
  for (let i = 0; i < 70; i++) {
    g.strokeStyle = r() > 0.5 ? "rgba(120,80,40,0.2)" : "rgba(255,230,190,0.13)";
    g.lineWidth = 1 + r() * 3;
    g.beginPath();
    const x = r() * c.width;
    g.moveTo(x, 0);
    g.bezierCurveTo(x + (r() - 0.5) * 18, 150, x + (r() - 0.5) * 18, 300, x + (r() - 0.5) * 10, 440);
    g.stroke();
  }
  // A label on the mount, the way stamps say what they print.
  g.fillStyle = "#fbf7ee";
  g.fillRect(36, 24, 168, 70);
  g.fillStyle = INK;
  g.font = `700 25px ${f.mono}`;
  g.textAlign = "center";
  g.fillText("INTERVIEW", 120, 68);
  g.textAlign = "left";
  return c;
}

/* ---------- lanyard: length L cm x 2 cm, 64 px per cm ---------- */

export const LANYARD_W = 2;
/** Strap before the first printed day, and after the last one, in cm. */
export const LANYARD_LEAD = 1.4;
export const LANYARD_TAIL = 1.0;
const LANYARD_PX = 64;

/**
 * A yellow woven strap with a true day scale printed along it: one tick a
 * day from the first step to the last, the step days long and dated.
 */
export function paintLanyard(f: Fonts, lengthCm: number, steps: readonly Step[], spanDays: number) {
  const W = Math.round(lengthCm * LANYARD_PX);
  const H = Math.round(LANYARD_W * LANYARD_PX);
  const [c, g] = make(W, H);
  g.fillStyle = "#ffc905";
  g.fillRect(0, 0, W, H);
  // Twill weave: fine diagonals, light and dark.
  for (let x = -H; x < W; x += 5) {
    g.strokeStyle = (x / 5) % 2 === 0 ? "rgba(255,248,200,0.22)" : "rgba(150,100,0,0.13)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, H);
    g.lineTo(x + H * 0.55, 0);
    g.stroke();
  }
  grain(g, W, H, 14, 61);
  // Woven selvedges.
  g.fillStyle = "rgba(160,110,0,0.32)";
  g.fillRect(0, 0, W, 5);
  g.fillRect(0, H - 5, W, 5);
  // Stitched hem at the loose end.
  g.fillStyle = "rgba(150,100,0,0.28)";
  g.fillRect(0, 0, 34, H);
  g.strokeStyle = "rgba(90,60,0,0.55)";
  g.setLineDash([7, 6]);
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(40, 8);
  g.lineTo(40, H - 8);
  g.stroke();
  g.setLineDash([]);

  // Day scale.
  const x0 = LANYARD_LEAD * LANYARD_PX;
  const x1 = W - LANYARD_TAIL * LANYARD_PX;
  const perDay = (x1 - x0) / Math.max(1, spanDays);
  g.fillStyle = "rgba(20,18,12,0.86)";
  g.fillRect(x0, H - 30, x1 - x0, 3);
  for (let d = 0; d <= spanDays; d++) {
    const x = x0 + d * perDay;
    g.fillRect(x - 1.5, H - 44, 3, 14);
  }
  const marked = new Map<number, string>();
  for (const s of steps) marked.set(s.day, s.date.toUpperCase());
  g.font = `700 40px ${f.mono}`;
  for (const [day, label] of marked) {
    const x = x0 + day * perDay;
    g.fillRect(x - 3, H - 64, 6, 34);
    const w = g.measureText(label).width;
    // Keep each date on the strap and clear of its neighbours: right of its tick in the first half, left of it after.
    const tx = day <= spanDays / 2 ? x + 10 : x - w - 10;
    g.fillText(label, tx, 56);
  }
  return c;
}

/* ---------- role ID card: 5.4 x 8.6 cm, 100 px per cm ---------- */

export function paintRoleCard(f: Fonts, role: Role, seed: number) {
  const [c, g] = make(540, 860);
  g.fillStyle = "#fbfbf8";
  g.fillRect(0, 0, c.width, c.height);
  grain(g, c.width, c.height, 5, 90 + seed);

  // Band with the slot a lanyard clip goes through.
  g.fillStyle = INK;
  g.fillRect(0, 0, c.width, 200);
  g.fillStyle = "#4a4945";
  g.beginPath();
  g.roundRect(c.width / 2 - 80, 36, 160, 30, 15);
  g.fill();
  g.fillStyle = "#fbfbf8";
  g.font = `700 44px ${f.mono}`;
  fit(g, role.band, (px) => `700 ${px}px ${f.mono}`, 44, c.width - 90);
  const tracking = role.band.length > 9 ? 4 : 9;
  const bw = spacedWidth(g, role.band, tracking);
  spaced(g, role.band, (c.width - bw) / 2, 160, tracking);

  // Role title, as large as fits in three lines.
  g.fillStyle = INK;
  condensed(g, true);
  // Long titles take a fourth line rather than shrinking out of reach.
  const room = c.width - 112;
  let px = 78;
  let lines: string[] = [];
  const set = (at: number, most: number) => {
    px = at;
    g.font = `850 ${px}px ${f.display}`;
    lines = wrap(g, role.role, room, most);
    // A long word stays on a line of its own, however wide it is.
    return lines.every((line) => g.measureText(line).width <= room);
  };
  while (!(set(px, 99) && lines.length <= 3) && px > 62) px -= 4;
  if (lines.length > 3) while (!set(px, 4) && px > 46) px -= 2;
  let y = 262 + px;
  for (const line of lines) {
    g.fillText(line, 48, y);
    y += px * 0.98;
  }
  condensed(g, false);
  g.fillStyle = "#4f4d47";
  g.font = `600 26px ${f.mono}`;
  const orgLines = wrap(g, role.org.toUpperCase(), c.width - 100, lines.length > 3 ? 1 : 2);
  y += 6;
  for (const line of orgLines) {
    g.fillText(line, 50, y);
    y += 34;
  }

  // The year it started, big enough to read at arm's length.
  g.fillStyle = INK;
  condensed(g, true);
  g.font = `900 128px ${f.display}`;
  g.fillText(role.start.slice(-4), 44, 724);
  condensed(g, false);
  g.fillStyle = "#4f4d47";
  g.font = `700 25px ${f.mono}`;
  g.fillText(role.period.toUpperCase(), 50, 760);
  g.fillStyle = INK;
  barcode(g, 50, 784, c.width - 100, 42, 40 + seed, 5);
  return c;
}

/* ---------- steel rule: L x 2.6 cm, 80 px per cm ---------- */

const RULE_PX = 80;

/** `k` draws it smaller; `named` says at which end it says that it is to scale. */
export function paintRule(f: Fonts, lengthCm: number, k = 1, named: "start" | "end" = "end") {
  const W = Math.round(lengthCm * RULE_PX);
  const H = Math.round(2.6 * RULE_PX);
  const [c, g] = make(Math.round(W * k), Math.round(H * k));
  g.scale(k, k);
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, "#b9bdc2");
  grd.addColorStop(0.5, "#a7acb2");
  grd.addColorStop(1, "#bbc0c5");
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  const r = rng(31);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.06)";
    g.fillRect(0, r() * H, W, 1.3);
  }
  g.fillStyle = "#111214";
  const start = 0.4 * RULE_PX;
  const mmCount = Math.floor((lengthCm - 0.8) * 10);
  for (let mm = 0; mm <= mmCount; mm++) {
    const x = start + mm * (RULE_PX / 10);
    const len = mm % 10 === 0 ? 72 : mm % 5 === 0 ? 50 : 30;
    g.fillRect(x - 2.2, 0, 4.4, len);
  }
  g.font = `700 42px ${f.mono}`;
  g.textAlign = "center";
  for (let cm = 0; cm * 10 <= mmCount; cm++) g.fillText(String(cm), start + cm * RULE_PX, 128);
  g.textAlign = "left";
  g.font = `600 27px ${f.mono}`;
  const t = "TO SCALE";
  spaced(g, t, named === "start" ? 30 : W - spacedWidth(g, t, 5) - 30, H - 22, 5);
  return c;
}

/* ---------- tray floor: flocked lining, a seamless 4 cm tile, 64 px per cm ---------- */

export function paintFlock() {
  const [c, g] = make(256, 256);
  g.fillStyle = "#cfd0d4";
  g.fillRect(0, 0, 256, 256);
  const r = rng(404);
  // Short fibres in every direction, light and dark, wrapped at the edges so the tile repeats.
  for (let i = 0; i < 2600; i++) {
    const x = r() * 256;
    const y = r() * 256;
    const a = r() * Math.PI;
    const len = 2 + r() * 5;
    g.strokeStyle = r() > 0.5 ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.14)";
    g.lineWidth = 0.8 + r() * 0.8;
    for (const [ox, oy] of [[0, 0], [-256, 0], [0, -256], [-256, -256]]) {
      g.beginPath();
      g.moveTo(x + ox, y + oy);
      g.lineTo(x + ox + Math.cos(a) * len, y + oy + Math.sin(a) * len);
      g.stroke();
    }
  }
  grain(g, 256, 256, 16, 405);
  return c;
}
