/**
 * Printed surfaces for "Off the field": the back of the yellow card, the
 * match notebook's label, the coach's clipboard sheet, and the folded map.
 * Every printed fact is passed in from field-data.ts or field-geo.ts; the
 * rest is plainly decorative (rules, hatching, a compass, the play sketch).
 * No three.js here.
 */
import { fitText } from "../../desk/kit/text-fit";
import { grain } from "../../desk/kit/grain";
import { pen } from "@/components/v4/desk/kit/pen";

import { BAND, BAND_RECT, DETAIL, MAP_RECT, MARKS, SHEET, project, toDetail, type Mark, type Pt } from "./field-geo";
import { LAND_AEGEAN, LAND_MAIN } from "./field-land";

export type Fonts = { display: string; mono: string };

const INK = "#161616";
export const CARD_YELLOW = "#ffd400";

/**
 * A canvas for a w x h print, stored at density d (1 = as given). Painters draw in the full-size
 * coordinates (the context is scaled); `s` is that size, `c.width` the stored one.
 */
function make(w: number, h: number, d = 1) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * d));
  c.height = Math.max(1, Math.round(h * d));
  const g = pen(c);
  g.scale(c.width / w, c.height / h);
  g.textBaseline = "alphabetic";
  return [c, g, { width: w, height: h }] as const;
}

/** Deterministic noise so every visit prints the same. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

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

/** Shrink a font until the text fits a width. */
function fit(g: CanvasRenderingContext2D, text: string, font: (px: number) => string, start: number, maxW: number) {
  return fitText(g, text, (px) => (g.font = font(px)), start, maxW);
}

/* ---------- the yellow card's back, 8 x 11 cm at 100 px per cm ---------- */

export type CardBackText = { big: [string, string]; lines: [string, string]; foot: [string, string]; kicker: string };

export function paintCardBack(f: Fonts, t: CardBackText) {
  const [c, g] = make(800, 1100);
  g.fillStyle = CARD_YELLOW;
  g.fillRect(0, 0, c.width, c.height);
  grain(g, c.width, c.height, 5, 29);
  g.fillStyle = INK;

  g.font = `600 34px ${f.mono}`;
  spaced(g, t.kicker, 64, 104, 7);
  g.fillRect(64, 130, c.width - 128, 6);

  // The record in condensed type (the stretch lives in the shorthand: setting font resets it).
  const big = (px: number) => `900 extra-condensed ${px}px ${f.display}`;
  const px = Math.min(fit(g, t.big[0], big, 420, c.width - 116), fit(g, t.big[1], big, 420, c.width - 116));
  g.font = big(px);
  const b1 = 140 + px * 0.9;
  const b2 = b1 + px * 0.86;
  g.fillText(t.big[0], 54, b1);
  g.fillText(t.big[1], 54, b2);

  g.fillRect(64, b2 + 34, c.width - 128, 6);
  const sub = (p: number) => `800 condensed ${p}px ${f.display}`;
  const sp = Math.min(fit(g, t.lines[0], sub, 104, c.width - 128), fit(g, t.lines[1], sub, 104, c.width - 128));
  g.font = sub(sp);
  g.fillText(t.lines[0], 62, b2 + 40 + sp * 1.02);
  g.fillText(t.lines[1], 62, b2 + 40 + sp * 2.08);

  g.font = `600 32px ${f.mono}`;
  spaced(g, t.foot[0], 64, c.height - 104, 4);
  spaced(g, t.foot[1], 64, c.height - 58, 4);
  return c;
}

/* ---------- the match notebook's cover, 9 x 13 cm at 100 px per cm ---------- */

export function paintNotebook(f: Fonts, label: { title: string; org: string; place: string; dates: string }) {
  const [c, g] = make(900, 1300);
  g.fillStyle = "#1c1c1f";
  g.fillRect(0, 0, c.width, c.height);
  // Pebbled leatherette.
  const r = rng(91);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.22)";
    g.beginPath();
    g.arc(r() * c.width, r() * c.height, 1 + r() * 3.2, 0, Math.PI * 2);
    g.fill();
  }
  // Blind-stamped border.
  g.strokeStyle = "rgba(255,255,255,0.07)";
  g.lineWidth = 5;
  g.beginPath();
  g.roundRect(46, 46, c.width - 92, c.height - 92, 22);
  g.stroke();

  // A paper label, stuck on a little crooked.
  g.save();
  g.translate(410, 360);
  g.rotate(-0.025);
  g.fillStyle = "rgba(0,0,0,0.35)";
  g.fillRect(-300 + 6, -200 + 10, 600, 400);
  g.fillStyle = "#f4f1e8";
  g.fillRect(-300, -200, 600, 400);
  g.fillStyle = "#c81d17";
  g.fillRect(-300, -200, 600, 16);
  g.fillStyle = INK;
  g.font = `600 30px ${f.mono}`;
  spaced(g, label.title, -262, -126, 6);
  g.fillRect(-262, -102, 524, 3);
  g.font = `800 50px ${f.display}`;
  fit(g, label.org, (p) => `800 ${p}px ${f.display}`, 50, 524);
  g.fillText(label.org, -262, -26);
  g.fillStyle = "#3d3b36";
  g.font = `600 30px ${f.mono}`;
  spaced(g, label.place, -262, 46, 4);
  spaced(g, label.dates, -262, 98, 4);
  // Ruled lines for notes.
  g.strokeStyle = "rgba(60,90,140,0.28)";
  g.lineWidth = 2;
  for (const y of [140, 176]) {
    g.beginPath();
    g.moveTo(-262, y);
    g.lineTo(262, y);
    g.stroke();
  }
  g.restore();
  return c;
}

/* ---------- the coach's clipboard sheet, 21.6 x 27.9 cm at 60 px per cm ---------- */

/** A hand-drawn line: small wobble, round ends. */
function scribble(g: CanvasRenderingContext2D, pts: Pt[], r: () => number, wobble = 2.2) {
  g.beginPath();
  pts.forEach(([x, y], i) => {
    const jx = (r() - 0.5) * wobble;
    const jy = (r() - 0.5) * wobble;
    if (i === 0) g.moveTo(x + jx, y + jy);
    else g.lineTo(x + jx, y + jy);
  });
  g.stroke();
}

function arrowHead(g: CanvasRenderingContext2D, from: Pt, to: Pt, size: number) {
  const a = Math.atan2(to[1] - from[1], to[0] - from[0]);
  g.beginPath();
  g.moveTo(to[0] - size * Math.cos(a - 0.45), to[1] - size * Math.sin(a - 0.45));
  g.lineTo(to[0], to[1]);
  g.lineTo(to[0] - size * Math.cos(a + 0.45), to[1] - size * Math.sin(a + 0.45));
  g.stroke();
}

export function paintClipboard(f: Fonts, head: { org: string; team: string; dates: string; form: string }) {
  const [c, g] = make(1296, 1674);
  g.fillStyle = "#fbfaf5";
  g.fillRect(0, 0, c.width, c.height);
  grain(g, c.width, c.height, 6, 33);

  // The form's header: printed labels, then the team in heavy type.
  g.fillStyle = INK;
  g.font = `600 34px ${f.mono}`;
  spaced(g, head.form, 84, 292, 8);
  const tw = spacedWidth(g, head.team, 6);
  spaced(g, head.team, c.width - 84 - tw, 292, 6);
  g.fillRect(84, 316, c.width - 168, 4);
  fit(g, head.org, (p) => `800 condensed ${p}px ${f.display}`, 78, c.width - 168);
  g.fillText(head.org, 82, 400);
  g.fillStyle = "#4a4740";
  g.font = `600 32px ${f.mono}`;
  spaced(g, head.dates, 86, 452, 5);

  // A half court, basket at the top, printed in pale blue. 21 px per foot.
  const ft = 21;
  const ox = c.width / 2;
  const oy = 512;
  const P = (x: number, y: number): Pt => [ox + x * ft, oy + y * ft];
  g.strokeStyle = "#86a9c9";
  g.lineWidth = 5;
  g.strokeRect(ox - 25 * ft, oy, 50 * ft, 47 * ft);
  g.strokeRect(ox - 6 * ft, oy, 12 * ft, 19 * ft);
  g.beginPath();
  g.arc(...P(0, 19), 6 * ft, 0, Math.PI);
  g.stroke();
  g.setLineDash([16, 14]);
  g.beginPath();
  g.arc(...P(0, 19), 6 * ft, Math.PI, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  const r3 = 19.75;
  g.beginPath();
  g.moveTo(...P(-r3, 0));
  g.lineTo(...P(-r3, 5.25));
  g.arc(...P(0, 5.25), r3 * ft, Math.PI, 0, true);
  g.lineTo(...P(r3, 0));
  g.stroke();
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(...P(-3, 4));
  g.lineTo(...P(3, 4));
  g.stroke();
  g.lineWidth = 5;
  g.beginPath();
  g.arc(...P(0, 5.25), 0.75 * ft, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(...P(0, 47), 6 * ft, Math.PI, Math.PI * 2);
  g.stroke();

  // The play, in marker: O for offence, X for defence. An illustrative sketch.
  const r = rng(17);
  const marker = "#1b2748";
  g.lineCap = "round";
  g.lineJoin = "round";
  const O: Record<string, Pt> = { 1: [0, 29], 2: [17.5, 20], 3: [-17.5, 20], 4: [8, 15.5], 5: [-7, 6.5] };
  const X: Pt[] = [
    [0.6, 25.4],
    [14.4, 17.6],
    [-14.4, 17.4],
    [6.4, 12.2],
    [-5.2, 3.9],
  ];
  g.strokeStyle = "#b3261e";
  g.lineWidth = 9;
  for (const [x, y] of X) {
    const [cx, cy] = P(x, y);
    scribble(
      g,
      [
        [cx - 24, cy - 24],
        [cx + 24, cy + 24],
      ],
      r,
      3,
    );
    scribble(
      g,
      [
        [cx + 24, cy - 24],
        [cx - 24, cy + 24],
      ],
      r,
      3,
    );
  }
  g.strokeStyle = marker;
  g.fillStyle = marker;
  g.lineWidth = 9;
  for (const [n, [x, y]] of Object.entries(O)) {
    const [cx, cy] = P(x, y);
    g.beginPath();
    g.ellipse(cx, cy, 34, 31, r() * 0.6, 0.25, Math.PI * 2 + 0.3);
    g.stroke();
    g.font = `700 36px ${f.mono}`;
    g.fillText(n, cx + 34, cy - 30);
  }
  g.lineWidth = 8;
  // 1 passes to 2: dashed.
  g.setLineDash([22, 18]);
  const pa = P(2.2, 27.6);
  const pb = P(15.2, 21.2);
  scribble(g, [pa, [(pa[0] + pb[0]) / 2 + 6, (pa[1] + pb[1]) / 2 - 34], pb], r, 1);
  g.setLineDash([]);
  arrowHead(g, P(12.6, 21.4), pb, 34);
  // 1 cuts to the rim down the middle of the lane.
  const cut: Pt[] = [P(-0.6, 26.6), P(-1.6, 20), P(-0.8, 13.5), P(0.2, 8.6)];
  scribble(g, cut, r);
  arrowHead(g, cut[2], cut[3], 34);
  // 5 screens for 3: a line ending in a bar.
  const s0 = P(-7.4, 8.6);
  const s1 = P(-11.6, 14.4);
  scribble(g, [s0, s1], r, 2);
  const sa = Math.atan2(s1[1] - s0[1], s1[0] - s0[0]) + Math.PI / 2;
  scribble(
    g,
    [
      [s1[0] - Math.cos(sa) * 30, s1[1] - Math.sin(sa) * 30],
      [s1[0] + Math.cos(sa) * 30, s1[1] + Math.sin(sa) * 30],
    ],
    r,
    2,
  );
  // 3 curls off the screen to the corner.
  const curl: Pt[] = [P(-16.2, 17.4), P(-14.2, 12.4), P(-17.6, 7.4), P(-21.4, 3.6)];
  scribble(g, curl, r);
  arrowHead(g, curl[2], curl[3], 34);

  g.strokeStyle = "rgba(60,90,140,0.25)";
  g.lineWidth = 2;
  for (let y = oy + 47 * ft + 56; y < c.height - 50; y += 54) {
    g.beginPath();
    g.moveTo(84, y);
    g.lineTo(c.width - 84, y);
    g.stroke();
  }
  return c;
}

/* ---------- circled flight numbers, jotted in pencil beside each leg ---------- */

/** One row of `n` cells, 128 px each: a hand-drawn ring and the number, in white on clear. */
export function paintNumerals(f: Fonts, n: number) {
  const cell = 128;
  const [c, g] = make(cell * n, cell);
  const r = rng(43);
  g.strokeStyle = "#ffffff";
  g.fillStyle = "#ffffff";
  g.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const cx = i * cell + cell / 2;
    const cy = cell / 2;
    g.lineWidth = 7;
    g.beginPath();
    // Not quite closed, the way a quick circle is.
    const start = -1.9 + r() * 0.5;
    g.ellipse(cx, cy, 50, 47, r() * 0.5, start, start + Math.PI * 2 + 0.35);
    g.stroke();
    const label = String(i + 1);
    g.font = `700 ${label.length > 1 ? 54 : 62}px ${f.mono}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(label, cx + 1, cy + 3);
  }
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  return c;
}

/* ---------- the folded map, 44 x 26 cm ---------- */

export type MapText = {
  title: string;
  lines: string[];
  note: string[];
  band: string;
  detail: string;
};

/** Pixels per centimetre of the printed map. */
export const MAP_PX = 56;

type Proj = (lng: number, lat: number) => Pt;

const SEA = "#cadfe5";
const LAND = "#efe2c3";

function landPath(g: CanvasRenderingContext2D, rings: readonly (readonly number[])[], at: Proj, k: number) {
  g.beginPath();
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i += 2) {
      const [u, v] = at(ring[i] / 100, ring[i + 1] / 100);
      if (i === 0) g.moveTo(u * k, v * k);
      else g.lineTo(u * k, v * k);
    }
    g.closePath();
  }
}

/** Sea, water lining, land and coast inside the current clip. */
function paintGeography(
  g: CanvasRenderingContext2D,
  rings: readonly (readonly number[])[],
  at: Proj,
  k: number,
  line: number,
) {
  g.fillStyle = SEA;
  g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  // Water lining: rings of fine blue lines following every coast.
  landPath(g, rings, at, k);
  g.lineJoin = "round";
  for (let i = 5; i >= 1; i--) {
    g.lineWidth = i * line * 4.2;
    g.strokeStyle = `rgba(70, 126, 150, ${0.06 + (5 - i) * 0.035})`;
    g.stroke();
    g.lineWidth = i * line * 4.2 - line * 1.5;
    g.strokeStyle = SEA;
    g.stroke();
  }
  g.fillStyle = LAND;
  g.fill();
  g.lineWidth = line;
  g.strokeStyle = "#3f525a";
  g.stroke();
}

function mapLabel(
  g: CanvasRenderingContext2D,
  f: Fonts,
  k: number,
  at: Pt,
  city: string,
  code: string,
  place: "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw",
  big = 1,
) {
  const x = at[0] * k;
  const y = at[1] * k;
  // The airport: a ringed dot.
  g.fillStyle = "#f6f2e8";
  g.beginPath();
  g.arc(x, y, 0.2 * k * big, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = INK;
  g.beginPath();
  g.arc(x, y, 0.13 * k * big, 0, Math.PI * 2);
  g.fill();

  const cityPx = 0.6 * k * big;
  const codePx = 0.4 * k * big;
  g.font = `800 ${cityPx}px ${f.display}`;
  const cw = g.measureText(city.toUpperCase()).width;
  g.font = `600 ${codePx}px ${f.mono}`;
  const kw = spacedWidth(g, code, codePx * 0.18);
  const w = Math.max(cw, kw);
  const gap = 0.34 * k * big;
  let lx = x + gap;
  let ly = y - gap * 0.2;
  if (place.includes("w")) lx = x - gap - w;
  if (place === "n" || place === "s") lx = x - w / 2;
  if (place.includes("n")) ly = y - gap - codePx * 1.15;
  if (place.includes("s")) ly = y + gap + cityPx * 0.8;
  if (place === "e" || place === "w") ly = y + cityPx * 0.3 - codePx * 0.6;
  // A paper halo keeps labels clear of lines beneath.
  g.lineJoin = "round";
  g.font = `800 ${cityPx}px ${f.display}`;
  g.strokeStyle = "rgba(243, 239, 228, 0.92)";
  g.lineWidth = 0.16 * k * big;
  g.strokeText(city.toUpperCase(), lx, ly);
  g.fillStyle = INK;
  g.fillText(city.toUpperCase(), lx, ly);
  g.font = `600 ${codePx}px ${f.mono}`;
  g.fillStyle = "#3b4246";
  spaced(g, code, lx, ly + codePx * 1.25, codePx * 0.18);
}

/** Where each label sits, clear of the pencil lines. */
const PLACE: Record<string, { main: Parameters<typeof mapLabel>[6]; detail: Parameters<typeof mapLabel>[6] }> = {
  BOS: { main: "se", detail: "se" },
  DUB: { main: "n", detail: "n" },
  ATH: { main: "e", detail: "w" },
  FCO: { main: "nw", detail: "nw" },
  JTR: { main: "e", detail: "e" },
  CHQ: { main: "s", detail: "s" },
};

/** The folded map's print, at MAP_PX per cm times density d (a phone shows it at about 20 px per cm). */
export function paintMap(f: Fonts, t: MapText, d = 1) {
  const k = MAP_PX;
  const [c, g, s] = make(SHEET.w * k, SHEET.h * k, d);
  g.fillStyle = "#f3efe4";
  g.fillRect(0, 0, s.width, s.height);

  const R = { x: MAP_RECT.u * k, y: MAP_RECT.v * k, w: MAP_RECT.w * k, h: MAP_RECT.h * k };

  // Main map.
  g.save();
  g.beginPath();
  g.rect(R.x, R.y, R.w, R.h);
  g.clip();
  paintGeography(g, LAND_MAIN, project, k, 2.2);

  // Graticule every ten degrees, skipping the squeezed band.
  g.strokeStyle = "rgba(70, 110, 125, 0.32)";
  g.lineWidth = 1.6;
  for (let lng = -70; lng <= 30; lng += 10) {
    if (lng > BAND.west && lng < BAND.east) continue;
    const [u] = project(lng, 0);
    g.beginPath();
    g.moveTo(u * k, R.y);
    g.lineTo(u * k, R.y + R.h);
    g.stroke();
  }
  for (let lat = 40; lat <= 50; lat += 10) {
    const [, v] = project(0, lat);
    g.beginPath();
    g.moveTo(R.x, v * k);
    g.lineTo(R.x + R.w, v * k);
    g.stroke();
  }

  // The squeezed Atlantic: hatched, with broken edges and its label.
  const b0 = BAND_RECT.u0 * k;
  const b1 = BAND_RECT.u1 * k;
  g.fillStyle = "#cadbdf";
  g.fillRect(b0, R.y, b1 - b0, R.h);
  g.save();
  g.beginPath();
  g.rect(b0, R.y, b1 - b0, R.h);
  g.clip();
  g.strokeStyle = "rgba(60, 100, 118, 0.3)";
  g.lineWidth = 2;
  for (let y = R.y - (b1 - b0); y < R.y + R.h + (b1 - b0); y += 0.32 * k) {
    g.beginPath();
    g.moveTo(b0, y + (b1 - b0) * 0.6);
    g.lineTo(b1, y);
    g.stroke();
  }
  g.restore();
  g.strokeStyle = "#2c3a40";
  g.lineWidth = 2.4;
  for (const x of [b0, b1]) {
    g.beginPath();
    const step = 0.42 * k;
    for (let y = R.y, i = 0; y <= R.y + R.h + 1; y += step, i++) {
      const dx = i % 2 === 0 ? -0.1 * k : 0.1 * k;
      if (i === 0) g.moveTo(x + dx, y);
      else g.lineTo(x + dx, y);
    }
    g.stroke();
  }
  g.save();
  g.translate((b0 + b1) / 2, R.y + R.h * 0.5);
  g.rotate(-Math.PI / 2);
  g.textAlign = "center";
  g.font = `700 ${0.5 * k}px ${f.mono}`;
  g.fillStyle = "rgba(243, 239, 228, 0.96)";
  const bw = spacedWidth(g, t.band, 0.08 * k) + 0.7 * k;
  g.fillRect(-bw / 2, -0.42 * k, bw, 0.8 * k);
  g.fillStyle = "#22313a";
  g.textAlign = "left";
  spaced(g, t.band, -bw / 2 + 0.35 * k, 0.18 * k, 0.08 * k);
  g.restore();

  // Where the detail comes from.
  const { source, view } = DETAIL;
  g.strokeStyle = INK;
  g.lineWidth = 2.6;
  g.setLineDash([0.22 * k, 0.14 * k]);
  g.beginPath();
  g.arc(source.c[0] * k, source.c[1] * k, source.r * k, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  g.restore();

  // Connector lines from the small circle to the detail, along outer tangents.
  {
    const dx = view.c[0] - source.c[0];
    const dy = view.c[1] - source.c[1];
    const d = Math.hypot(dx, dy);
    const base = Math.atan2(dy, dx);
    const off = Math.acos((view.r - source.r) / d);
    g.strokeStyle = "rgba(22,22,22,0.7)";
    g.lineWidth = 2.2;
    for (const s of [1, -1]) {
      // Outer tangents touch both circles at the same angle, a little behind square.
      const a = base + Math.PI - s * off;
      g.beginPath();
      g.moveTo((source.c[0] + Math.cos(a) * source.r) * k, (source.c[1] + Math.sin(a) * source.r) * k);
      g.lineTo((view.c[0] + Math.cos(a) * view.r) * k, (view.c[1] + Math.sin(a) * view.r) * k);
      g.stroke();
    }
  }

  // The detail circle.
  g.save();
  g.beginPath();
  g.arc(view.c[0] * k, view.c[1] * k, view.r * k, 0, Math.PI * 2);
  g.clip();
  paintGeography(g, LAND_AEGEAN, (lng, lat) => toDetail(project(lng, lat)), k, 2.6);
  g.restore();
  g.strokeStyle = INK;
  g.lineWidth = 5;
  g.beginPath();
  g.arc(view.c[0] * k, view.c[1] * k, view.r * k, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 1.6;
  g.beginPath();
  g.arc(view.c[0] * k, view.c[1] * k, view.r * k + 0.16 * k, 0, Math.PI * 2);
  g.stroke();
  // Its caption on a tab under the circle.
  g.font = `600 ${0.36 * k}px ${f.mono}`;
  const dw = spacedWidth(g, t.detail, 0.06 * k);
  const tx = view.c[0] * k - dw / 2;
  const ty = (view.c[1] + view.r) * k + 0.62 * k;
  g.fillStyle = "rgba(243, 239, 228, 0.96)";
  g.fillRect(tx - 0.24 * k, ty - 0.42 * k, dw + 0.48 * k, 0.6 * k);
  g.fillStyle = INK;
  spaced(g, t.detail, tx, ty, 0.06 * k);

  // Airports on the main map, and again in the detail.
  for (const m of MARKS as readonly Mark[]) {
    const place = PLACE[m.code] ?? { main: "e", detail: "e" };
    if (!m.detail) mapLabel(g, f, k, m.at, m.city, m.code, place.main);
    else if (m.code === "ATH") mapLabel(g, f, k, m.at, m.city, m.code, place.main, 0.85);
    else {
      g.fillStyle = INK;
      g.beginPath();
      g.arc(m.at[0] * k, m.at[1] * k, 0.09 * k, 0, Math.PI * 2);
      g.fill();
    }
    if (m.detail) mapLabel(g, f, k, m.detail, m.city, m.code, place.detail, 1.1);
  }

  // Compass, over the Bay of Biscay.
  {
    const [u, v] = project(-7.2, 45.6);
    const x = u * k;
    const y = v * k;
    const s = 0.95 * k;
    g.fillStyle = INK;
    g.beginPath();
    g.moveTo(x, y - s);
    g.lineTo(x + s * 0.2, y);
    g.lineTo(x, y + s * 0.62);
    g.lineTo(x - s * 0.2, y);
    g.closePath();
    g.fill();
    g.fillStyle = "#f3efe4";
    g.beginPath();
    g.moveTo(x, y + s * 0.62);
    g.lineTo(x + s * 0.2, y);
    g.lineTo(x, y);
    g.closePath();
    g.fill();
    g.font = `700 ${0.42 * k}px ${f.mono}`;
    g.fillStyle = INK;
    g.textAlign = "center";
    g.fillText("N", x, y - s - 0.16 * k);
    g.textAlign = "left";
  }

  // Title block, bottom left, over open ocean.
  {
    const x = (MAP_RECT.u + 0.55) * k;
    const w = 13.2 * k;
    const h = 5.7 * k;
    const y = (MAP_RECT.v + MAP_RECT.h - 0.55) * k - h;
    g.fillStyle = "rgba(246, 242, 232, 0.97)";
    g.fillRect(x, y, w, h);
    g.strokeStyle = INK;
    g.lineWidth = 3;
    g.strokeRect(x, y, w, h);
    g.lineWidth = 1.2;
    g.strokeRect(x + 0.12 * k, y + 0.12 * k, w - 0.24 * k, h - 0.24 * k);
    g.fillStyle = "#ffcc00";
    g.fillRect(x + 0.12 * k, y + 0.12 * k, 0.32 * k, h - 0.24 * k);
    g.fillStyle = INK;
    fit(g, t.title, (p) => `900 condensed ${p}px ${f.display}`, 1.7 * k, w - 1.4 * k);
    g.fillText(t.title, x + 0.85 * k, y + 1.72 * k);
    g.font = `700 ${0.44 * k}px ${f.mono}`;
    t.lines.forEach((line, i) => spaced(g, line, x + 0.88 * k, y + (2.5 + i * 0.64) * k, 0.06 * k));
    g.fillStyle = "#3b3d3e";
    g.font = `600 ${0.36 * k}px ${f.mono}`;
    t.note.forEach((line, i) => spaced(g, line, x + 0.88 * k, y + (4.15 + i * 0.52) * k, 0.03 * k));
  }

  // Frame.
  g.strokeStyle = INK;
  g.lineWidth = 3.4;
  g.strokeRect(R.x, R.y, R.w, R.h);
  g.lineWidth = 1.4;
  g.strokeRect(R.x - 0.2 * k, R.y - 0.2 * k, R.w + 0.4 * k, R.h + 0.4 * k);

  // Wear along the folds: the ink rubs off the creases.
  g.globalCompositeOperation = "source-over";
  for (const u of [SHEET.w / 4, SHEET.w / 2, (3 * SHEET.w) / 4]) {
    const x = u * k;
    const grd = g.createLinearGradient(x - 0.25 * k, 0, x + 0.25 * k, 0);
    grd.addColorStop(0, "rgba(255,255,255,0)");
    grd.addColorStop(0.5, "rgba(255,255,255,0.42)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(x - 0.25 * k, 0, 0.5 * k, s.height);
  }
  {
    const y = (SHEET.h / 2) * k;
    const grd = g.createLinearGradient(0, y - 0.25 * k, 0, y + 0.25 * k);
    grd.addColorStop(0, "rgba(255,255,255,0)");
    grd.addColorStop(0.5, "rgba(255,255,255,0.4)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, y - 0.25 * k, s.width, 0.5 * k);
  }
  grain(g, c.width, c.height, 7, 61);
  // Paper ages at the edges.
  const edge = g.createRadialGradient(
    s.width / 2,
    s.height / 2,
    s.height * 0.5,
    s.width / 2,
    s.height / 2,
    s.width * 0.62,
  );
  edge.addColorStop(0, "rgba(120, 96, 52, 0)");
  edge.addColorStop(1, "rgba(120, 96, 52, 0.16)");
  g.fillStyle = edge;
  g.fillRect(0, 0, s.width, s.height);
  return c;
}
