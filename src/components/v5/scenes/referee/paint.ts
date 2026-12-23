import { REFEREE_AXIS_RANGE as AXIS, REFEREE_STUDY as R } from "@/lib/v5/referee";
import { FELT, PITCH, PITCH_SCALE, RULE, SHEET, axisX } from "./layout";
import { pen } from "@/components/v4/desk/kit/pen";

/*
 * Canvas painters for the referee model's printed surfaces. Every canvas is laid out as seen from the front: its top
 * row is the back edge of the part (the GLB's UVs, read with flipY = false), its left column the part's left end.
 * Nothing here draws a number the site does not state: the forms are blank.
 */

export type Fonts = { display: string; mono: string };

function make(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  return [c, pen(c)] as const;
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** A small tile of grain, used as a repeating pattern (cheap noise at any size). */
function grainTile(seed: number, size: number, lo: number, hi: number) {
  const [c, g] = make(size, size);
  const img = g.createImageData(size, size);
  const r = rng(seed);
  for (let i = 0; i < size * size; i++) {
    const v = lo + (hi - lo) * r();
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 255;
    img.data[i * 4 + 3] = v;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/* ---------------------------------------------------------------- the felt and its chalk */

/**
 * The felt's top: pitch-green wool with a soft fibre grain, and the pitch marked in chalk at 1:250, a little uneven
 * and dusty as chalk is. `px` is pixels per centimetre.
 */
export function paintFelt(px: number) {
  const W = FELT.w * px;
  const H = FELT.d * px;
  const [c, g] = make(W, H);
  g.fillStyle = "#2f6a3c";
  g.fillRect(0, 0, W, H);
  // Fibre grain: two scales of speckle, light and dark.
  const fine = g.createPattern(grainTile(5, 192, 0, 34), "repeat")!;
  g.globalCompositeOperation = "soft-light";
  g.fillStyle = fine;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "source-over";
  const dark = grainTile(9, 160, 0, 22);
  const dg = pen(dark);
  dg.globalCompositeOperation = "source-in";
  dg.fillStyle = "#0d2414";
  dg.fillRect(0, 0, 160, 160);
  g.fillStyle = g.createPattern(dark, "repeat")!;
  g.fillRect(0, 0, W, H);
  // A faint mowing stripe, as on a real pitch's cloth: bands across the length.
  const bands = 12;
  for (let i = 0; i < bands; i++) {
    if (i % 2) continue;
    const x0 = W / 2 + ((i - bands / 2) * PITCH.len * px) / bands;
    g.fillStyle = "rgba(255,255,255,0.025)";
    g.fillRect(x0, (H - PITCH.wid * px) / 2, (PITCH.len * px) / bands, PITCH.wid * px);
  }

  // The chalk, drawn on its own layer and broken up by grain before it goes on the felt.
  const [k, kg] = make(W, H);
  const lw = 0.16 * px;
  kg.strokeStyle = "#f4f1e6";
  kg.fillStyle = "#f4f1e6";
  kg.lineWidth = lw;
  kg.lineCap = "round";
  kg.lineJoin = "round";
  const m = (v: number) => v * 100 * PITCH_SCALE * px; // metres on the pitch to canvas px
  const cx = W / 2;
  const cy = H / 2;
  const L = m(105) / 2;
  const B = m(68) / 2;
  const r = rng(21);
  // Each stroke goes on twice, a hair apart, as a hand-drawn chalk line does.
  const stroke = (draw: () => void) => {
    for (let pass = 0; pass < 2; pass++) {
      kg.save();
      kg.translate((r() - 0.5) * lw * 0.35, (r() - 0.5) * lw * 0.35);
      kg.globalAlpha = pass ? 0.55 : 0.9;
      kg.beginPath();
      draw();
      kg.stroke();
      kg.restore();
    }
  };
  stroke(() => kg.rect(cx - L, cy - B, 2 * L, 2 * B));
  stroke(() => {
    kg.moveTo(cx, cy - B);
    kg.lineTo(cx, cy + B);
  });
  stroke(() => kg.arc(cx, cy, m(9.15), 0, Math.PI * 2));
  for (const side of [-1, 1]) {
    const gx = cx + side * L;
    // Penalty area 16.5 m deep, 40.32 m wide; goal area 5.5 by 18.32; the spot at 11 m and its arc.
    stroke(() => kg.rect(Math.min(gx, gx - side * m(16.5)), cy - m(20.16), m(16.5), m(40.32)));
    stroke(() => kg.rect(Math.min(gx, gx - side * m(5.5)), cy - m(9.16), m(5.5), m(18.32)));
    const spot = gx - side * m(11);
    const a = Math.acos(5.5 / 9.15);
    stroke(() => (side > 0 ? kg.arc(spot, cy, m(9.15), Math.PI - a, Math.PI + a) : kg.arc(spot, cy, m(9.15), -a, a)));
    kg.beginPath();
    kg.arc(spot, cy, lw * 0.9, 0, Math.PI * 2);
    kg.fill();
    // Corner arcs, a quarter of a 1 m circle inside each corner (canvas y runs down, toward the front).
    for (const end of [-1, 1]) {
      stroke(() => {
        const start = side > 0 ? (end > 0 ? Math.PI : Math.PI / 2) : end > 0 ? -Math.PI / 2 : 0;
        kg.arc(gx, cy + end * B, m(1), start, start + Math.PI / 2);
      });
    }
  }
  kg.beginPath();
  kg.arc(cx, cy, lw * 0.9, 0, Math.PI * 2);
  kg.fill();
  // Break the chalk up: grain knocks holes in it, and a light dust sits around it.
  kg.globalCompositeOperation = "destination-out";
  kg.fillStyle = kg.createPattern(grainTile(33, 128, 0, 150), "repeat")!;
  kg.fillRect(0, 0, W, H);
  g.save();
  g.filter = `blur(${(0.12 * px).toFixed(1)}px)`;
  g.globalAlpha = 0.16;
  g.drawImage(k, 0, 0);
  g.restore();
  g.globalAlpha = 0.92;
  g.drawImage(k, 0, 0);
  g.globalAlpha = 1;
  return c;
}

/* ---------------------------------------------------------------- the steel rule */

const INK = "#141517";
const YELLOW = "#ffd21f";

/** "−0.40", "0", "+0.20" with a true minus sign. */
function tick(v: number) {
  if (Math.abs(v) < 1e-9) return "0";
  return (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2);
}

/**
 * The rule's top: satin stainless, graduated every 0.01 card per match along the front edge (longer every 0.05 and
 * 0.10), numbered every 0.10, the zero mark filled in yellow, and its unit in small print along the back.
 */
export function paintRule(f: Fonts) {
  const PX = 100;
  const len = RULE.x1 - RULE.x0;
  const W = len * PX;
  const H = RULE.w * PX;
  const [c, g] = make(W, H);
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, "#d6d9dc");
  grd.addColorStop(0.45, "#c7cbcf");
  grd.addColorStop(1, "#d2d5d8");
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  // Brushing along the length.
  const r = rng(41);
  for (let i = 0; i < 1100; i++) {
    g.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.035)";
    g.fillRect(r() * W * 0.2 - W * 0.1, r() * H, W * (0.4 + r()), 1 + r() * 1.4);
  }
  const x = (v: number) => (axisX(v) - RULE.x0) * PX;

  // The zero mark first, so the graduations sit on top of it: a yellow-filled engraving across the whole width.
  const z = x(0);
  g.fillStyle = "rgba(0,0,0,0.55)";
  g.fillRect(z - 12, 0, 24, H);
  g.fillStyle = YELLOW;
  g.fillRect(z - 9, 2, 18, H - 4);

  // Graduations hang from the front edge (the canvas bottom).
  g.fillStyle = INK;
  const steps = Math.round((AXIS.max - AXIS.min) * 100);
  for (let i = 0; i <= steps; i++) {
    const v = AXIS.min + i / 100;
    if (Math.abs(v) < 1e-9) continue;
    const major = i % 10 === 0;
    const mid = i % 5 === 0;
    const h = major ? 112 : mid ? 78 : 48;
    const w = major ? 6 : 4;
    g.fillRect(x(v) - w / 2, H - h, w, h);
  }
  // Numbers over the majors.
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.font = `700 70px ${f.mono}`;
  for (let i = 0; i <= steps; i += 10) {
    const v = AXIS.min + i / 100;
    if (Math.abs(v) < 1e-9) continue;
    g.fillText(tick(v), x(v), H - 132);
  }
  g.font = `800 84px ${f.mono}`;
  g.fillText("0", z + 58, H - 132);
  // The unit, small, along the back edge.
  g.textAlign = "left";
  g.font = `600 26px ${f.mono}`;
  g.fillStyle = "#3b3d41";
  g.fillText("Home minus away", x(AXIS.min) - 20, 44);
  g.textAlign = "right";
  g.fillText("Yellow cards per match", x(AXIS.max) + 20, 44);
  return c;
}

/* ---------------------------------------------------------------- the match sheets */

/** Ruled field: a label and a line to write on. */
function field(g: CanvasRenderingContext2D, label: string, x: number, y: number, w: number, labelW: number) {
  g.fillText(label, x, y);
  g.fillRect(x + labelW, y + 4, w - labelW, 2);
}

/**
 * A match sheet, the record each match became: the fields the study's three tables hold (date, referee, the score
 * at halftime and full time, fouls, possession, yellow cards) and a list for card events. Blank: no match is shown.
 */
export function paintSheet(f: Fonts) {
  const PX = 64;
  const W = SHEET.w * PX;
  const H = SHEET.d * PX;
  const [c, g] = make(W, H);
  g.fillStyle = "#f6f3ea";
  g.fillRect(0, 0, W, H);
  const pad = 0.75 * PX;
  g.fillStyle = "#1b1c1f";
  g.font = `800 ${0.52 * PX}px ${f.display}`;
  g.textBaseline = "alphabetic";
  g.fillText("Match sheet", pad, pad + 0.4 * PX);
  g.font = `600 ${0.24 * PX}px ${f.mono}`;
  g.fillStyle = "#55575c";
  g.fillText(R.season, pad, pad + 0.82 * PX);
  g.fillStyle = "#2b2d31";
  g.fillRect(pad, pad + 1.05 * PX, W - 2 * pad, 3);

  g.font = `600 ${0.25 * PX}px ${f.mono}`;
  g.fillStyle = "#3a3c41";
  let y = pad + 1.75 * PX;
  field(g, "Date", pad, y, W - 2 * pad, 1.3 * PX);
  y += 0.62 * PX;
  field(g, "Referee", pad, y, W - 2 * pad, 1.3 * PX);

  // The team table: Home and Away columns.
  y += 0.95 * PX;
  const col1 = pad + 3.5 * PX;
  const col2 = pad + 6.25 * PX;
  g.font = `700 ${0.26 * PX}px ${f.mono}`;
  g.fillText("Home", col1, y);
  g.fillText("Away", col2, y);
  g.fillRect(pad, y + 0.16 * PX, W - 2 * pad, 2);
  g.font = `600 ${0.24 * PX}px ${f.mono}`;
  for (const row of ["Halftime score", "Final score", "Fouls", "Possession", "Yellow cards"]) {
    y += 0.6 * PX;
    g.fillText(row, pad, y);
    g.fillRect(col1, y + 4, 2.2 * PX, 1.5);
    g.fillRect(col2, y + 4, 2.2 * PX, 1.5);
  }

  // Card events: minute, team, card.
  y += 0.95 * PX;
  g.font = `700 ${0.26 * PX}px ${f.mono}`;
  g.fillText("Card events", pad, y);
  g.font = `600 ${0.21 * PX}px ${f.mono}`;
  y += 0.48 * PX;
  g.fillStyle = "#6a6c71";
  g.fillText("Minute", pad, y);
  g.fillText("Team", pad + 2.3 * PX, y);
  g.fillText("Card", pad + 6.8 * PX, y);
  g.fillStyle = "#3a3c41";
  for (let i = 0; i < 6; i++) {
    y += 0.5 * PX;
    g.fillRect(pad, y, W - 2 * pad, 1.5);
  }
  return c;
}

/** The fixture list: request 1 of the 20, the list of the season's matches. Blank rows. */
export function paintFixtures(f: Fonts) {
  const PX = 64;
  const W = SHEET.w * PX;
  const H = SHEET.d * PX;
  const [c, g] = make(W, H);
  g.fillStyle = "#f4f1e8";
  g.fillRect(0, 0, W, H);
  const pad = 0.75 * PX;
  g.fillStyle = "#1b1c1f";
  g.font = `800 ${0.52 * PX}px ${f.display}`;
  g.fillText("Fixtures", pad, pad + 0.4 * PX);
  g.font = `600 ${0.24 * PX}px ${f.mono}`;
  g.fillStyle = "#55575c";
  g.fillText(`${R.season}, ${R.matches} matches`, pad, pad + 0.82 * PX);
  g.fillStyle = "#2b2d31";
  g.fillRect(pad, pad + 1.05 * PX, W - 2 * pad, 3);
  g.font = `700 ${0.22 * PX}px ${f.mono}`;
  let y = pad + 1.6 * PX;
  g.fillText("Date", pad, y);
  g.fillText("Home", pad + 2.6 * PX, y);
  g.fillText("Away", pad + 5.9 * PX, y);
  g.fillStyle = "#3a3c41";
  while (y < H - pad) {
    y += 0.46 * PX;
    g.fillRect(pad, y, W - 2 * pad, 1.2);
  }
  return c;
}
