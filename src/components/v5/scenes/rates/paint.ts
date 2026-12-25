import { grain } from "@/components/v4/desk/kit/grain";
import { pen } from "@/components/v4/desk/kit/pen";
import { RATES } from "@/lib/v5/rates";
import {
  BOARD,
  BOARD_D,
  BOARD_W,
  CARD,
  DB,
  FLAG,
  FUNDS,
  HEDGE,
  HIKE_X,
  LANES,
  LANE_PITCH,
  MONTHS,
  PENSION,
  PIECE,
  QUARTERS,
  ROWS,
  STRIP,
  STRIPS,
  T0,
  T1,
  TRAY,
  TRAYS,
  WINDOW,
  laneZ,
  quarterX,
  socketZ,
  xAt,
} from "./layout";

export type Fonts = { display: string; mono: string };

const PAPER = "#f3efe5";
const INK = "#1b1a18";
const MUTED = "rgba(27, 26, 24, 0.6)";
const RULE = "rgba(27, 26, 24, 0.16)";
const RED = "#c8372d";

/** A canvas the size a print will be (its texture's storage is allocated once, at that size). */
export function printCanvas(w: number, h: number, ppc: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(w * ppc);
  c.height = Math.round(h * ppc);
  return c;
}

export const boardCanvas = (ppc: number) => printCanvas(BOARD_W, BOARD_D, ppc);

/** Text no wider than `max` cm: the font shrinks to fit. */
function fitText(g: CanvasRenderingContext2D, text: string, x: number, y: number, weight: number, size: number, family: string, max: number) {
  g.font = `${weight} ${size}px ${family}`;
  const w = g.measureText(text).width;
  if (w > max) g.font = `${weight} ${(size * max) / w}px ${family}`;
  g.fillText(text, x, y);
}

function line(g: CanvasRenderingContext2D, x0: number, z0: number, x1: number, z1: number, width: number, color: string) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x0, z0);
  g.lineTo(x1, z1);
  g.stroke();
}

/**
 * The board's top, seen from above (the canvas's top edge is the board's back), drawn in desk centimetres: the title,
 * the rate band, the quarters and months, ten lanes in two groups, the hike's red line, the December-to-June bracket,
 * the captions for the strips and trays, and the sources. Without fonts yet, the paper and the rules only.
 */
export function paintBoard(c: HTMLCanvasElement, f: Fonts | null, ppc: number) {
  const g = pen(c);
  g.setTransform(ppc, 0, 0, ppc, -BOARD.x0 * ppc, -BOARD.z0 * ppc);
  g.fillStyle = PAPER;
  g.fillRect(BOARD.x0, BOARD.z0, BOARD_W, BOARD_D);
  // A printed frame, inside the board's rounded corners.
  g.strokeStyle = RULE;
  g.lineWidth = 0.035;
  g.strokeRect(BOARD.x0 + 1.3, BOARD.z0 + 1.3, BOARD_W - 2.6, BOARD_D - 2.6);

  // Quarter columns over the lanes: every other one shaded.
  for (let q = 0; q < 4; q++) {
    if (q % 2 === 1) {
      g.fillStyle = "rgba(92, 72, 40, 0.045)";
      g.fillRect(xAt(q * 3), ROWS.quarters - 0.9, xAt(q * 3 + 3) - xAt(q * 3), LANES.z1 - ROWS.quarters + 0.9);
    }
  }

  // The rate band.
  const band = { z0: ROWS.rate - 2.1, z1: ROWS.rate + 1.9 };
  g.fillStyle = "rgba(27, 26, 24, 0.05)";
  g.fillRect(T0, band.z0, T1 - T0, band.z1 - band.z0);
  for (let q = 1; q < 4; q++) line(g, xAt(q * 3), band.z0, xAt(q * 3), band.z1, 0.03, RULE);
  line(g, T0, ROWS.rate + 0.9, T1, ROWS.rate + 0.9, 0.025, RULE);
  // Where the flag will stand.
  g.strokeStyle = RULE;
  g.lineWidth = 0.04;
  g.beginPath();
  g.arc(FLAG.x, FLAG.z, 0.42, 0, Math.PI * 2);
  g.stroke();

  // Months and quarters, with ticks; quarter lines run down through the lanes.
  for (let m = 0; m <= 12; m++) {
    const x = xAt(m);
    const major = m % 3 === 0;
    line(g, x, ROWS.months + 0.35, x, ROWS.months + (major ? 0.95 : 0.7), major ? 0.04 : 0.03, major ? MUTED : RULE);
    if (major) line(g, x, LANES.z0, x, LANES.z1, 0.025, RULE);
  }
  line(g, T0, ROWS.months + 0.35, T1, ROWS.months + 0.35, 0.03, RULE);

  // Lanes: a rule between neighbours, a stronger one between the two groups.
  for (let k = 0; k <= FUNDS; k++) {
    const z = k === 0 ? LANES.z0 : k === FUNDS ? LANES.z1 : k === 5 ? (laneZ(4) + laneZ(5)) / 2 : laneZ(k) - LANE_PITCH / 2;
    line(g, T0, z, T1, z, k === 5 ? 0.04 : 0.022, RULE);
  }
  // The spot at the head of each lane where its piece stands.
  for (let k = 0; k < FUNDS; k++) {
    g.strokeStyle = "rgba(27, 26, 24, 0.3)";
    g.lineWidth = 0.035;
    g.beginPath();
    g.arc(PIECE.x, laneZ(k), PIECE.r + 0.16, 0, Math.PI * 2);
    g.stroke();
    line(g, PIECE.x + PIECE.r + 0.5, laneZ(k), T0 - 0.4, laneZ(k), 0.022, RULE);
  }
  // Group brackets.
  const bx = PIECE.x - PIECE.r - 1.3;
  for (const group of [HEDGE, PENSION]) {
    const z0 = laneZ(group[0]) - 0.8;
    const z1 = laneZ(group[group.length - 1]) + 0.8;
    g.strokeStyle = MUTED;
    g.lineWidth = 0.04;
    g.beginPath();
    g.moveTo(bx + 0.35, z0);
    g.lineTo(bx, z0);
    g.lineTo(bx, z1);
    g.lineTo(bx + 0.35, z1);
    g.stroke();
  }

  // The hike: a red line from the rate band to below the lanes.
  line(g, HIKE_X, band.z0, HIKE_X, LANES.z1 + 1.2, 0.09, RED);

  // December to June: a bracket under the lanes, its caption set into the line.
  const bz = ROWS.bracket;
  const mid = (WINDOW.x0 + WINDOW.x1) / 2;
  const gapHalf = 3.4;
  g.strokeStyle = INK;
  g.lineWidth = 0.05;
  g.beginPath();
  g.moveTo(WINDOW.x0, bz - 0.55);
  g.lineTo(WINDOW.x0, bz);
  g.lineTo(mid - gapHalf, bz);
  g.moveTo(mid + gapHalf, bz);
  g.lineTo(WINDOW.x1, bz);
  g.lineTo(WINDOW.x1, bz - 0.55);
  g.stroke();

  // The database's spot.
  g.strokeStyle = RULE;
  g.lineWidth = 0.035;
  g.beginPath();
  g.arc(DB.x, DB.z, DB.base.r + 0.3, 0, Math.PI * 2);
  g.stroke();

  if (f) printWords(g, f, { bx, bz, mid });

  g.setTransform(1, 0, 0, 1, 0, 0);
  grain(g, c.width, c.height, 7, 3200);
  return c;
}

function printWords(g: CanvasRenderingContext2D, f: Fonts, at: { bx: number; bz: number; mid: number }) {
  g.textBaseline = "alphabetic";

  // Title, and the course.
  g.fillStyle = INK;
  g.textAlign = "left";
  g.font = `850 1.55px ${f.display}`;
  g.fillText(RATES.title.toUpperCase(), T0, ROWS.title + 0.55);
  const tw = g.measureText(RATES.title.toUpperCase()).width;
  g.fillStyle = MUTED;
  fitText(g, RATES.headline, T0 + tw + 1.1, ROWS.title + 0.5, 500, 0.66, f.display, 30);
  g.textAlign = "right";
  g.fillStyle = INK;
  g.font = `700 0.4px ${f.mono}`;
  g.fillText(`${RATES.code} · ${RATES.course.toUpperCase()} · ${RATES.term.toUpperCase()}`, BOARD.x1 - 2.2, ROWS.title - 0.05);
  g.fillStyle = MUTED;
  g.font = `500 0.36px ${f.mono}`;
  g.fillText(`${RATES.badge.toUpperCase()} · ${RATES.team === 6 ? "SIX" : RATES.team}-PERSON TEAM`, BOARD.x1 - 2.2, ROWS.title + 0.6);

  // The rate band's caption.
  g.textAlign = "left";
  g.fillStyle = INK;
  g.font = `700 0.38px ${f.mono}`;
  g.fillText("RATES", T0 + 0.45, ROWS.rate - 1.25);
  g.fillStyle = MUTED;
  g.font = `500 0.34px ${f.mono}`;
  g.fillText("2-YEAR TREASURY YIELD AND THE FED’S RATE", T0 + 2.3, ROWS.rate - 1.25);
  // The hike, in red, beside its line.
  g.fillStyle = RED;
  g.font = `700 0.46px ${f.mono}`;
  g.fillText(RATES.hikeShort.toUpperCase(), HIKE_X + 0.7, ROWS.rate - 0.15);
  g.font = `600 0.36px ${f.mono}`;
  g.fillText("FED RATE HIKE", HIKE_X + 0.7, ROWS.rate + 0.5);

  // Quarters and months.
  g.textAlign = "center";
  g.fillStyle = INK;
  g.font = `700 0.52px ${f.mono}`;
  QUARTERS.forEach((q, i) => g.fillText(q.toUpperCase(), quarterX(i), ROWS.quarters + 0.18));
  g.fillStyle = MUTED;
  g.font = `500 0.34px ${f.mono}`;
  MONTHS.forEach((m, i) => g.fillText(m, xAt(i + 0.5), ROWS.months + 0.12));

  // The groups, read up the board's left edge.
  g.fillStyle = INK;
  g.font = `700 0.4px ${f.mono}`;
  for (const [group, name] of [
    [HEDGE, "HEDGE FUNDS"],
    [PENSION, "PENSION FUNDS"],
  ] as const) {
    const zc = (laneZ(group[0]) + laneZ(group[group.length - 1])) / 2;
    g.save();
    g.translate(at.bx - 0.45, zc);
    g.rotate(-Math.PI / 2);
    g.textAlign = "center";
    g.fillText(name, 0, 0);
    g.restore();
  }

  // The bracket's caption, and the strips' captions.
  g.fillStyle = INK;
  g.textAlign = "center";
  g.font = `700 0.56px ${f.mono}`;
  g.fillText("DECEMBER TO JUNE", at.mid, at.bz + 0.2);
  // Right-aligned against each strip's left end, inside the window.
  g.textAlign = "right";
  const captionX = STRIP.cx - STRIP.w / 2 - 0.6;
  const captions = [
    ["CUT RATE-", "SENSITIVE WEIGHT"],
    ["SAME, PRICE", "MOVES REMOVED"],
  ];
  g.fillStyle = INK;
  STRIPS.forEach((s, i) => {
    fitText(g, captions[i][0], captionX, s.z - 0.12, 700, 0.46, f.mono, captionX - WINDOW.x0 - 0.3);
    fitText(g, captions[i][1], captionX, s.z + 0.5, 700, 0.46, f.mono, captionX - WINDOW.x0 - 0.3);
  });

  // The trays.
  const left = TRAY.cx - TRAY.w / 2;
  g.textAlign = "center";
  g.fillStyle = INK;
  g.font = `700 0.56px ${f.mono}`;
  g.fillText("AROUND THE HIKE", TRAY.cx, TRAYS.sold.z - TRAY.d / 2 - 2.2);
  g.textAlign = "left";
  g.font = `700 0.5px ${f.mono}`;
  g.fillText("NET SELLERS", left, TRAYS.sold.z - TRAY.d / 2 - 0.55);
  g.fillText("MOVED MONEY IN", left, TRAYS.in.z - TRAY.d / 2 - 0.55);
  g.textAlign = "right";
  g.fillStyle = MUTED;
  g.font = `650 0.38px ${f.mono}`;
  for (const tray of ["sold", "in"] as const) {
    g.fillText("HEDGE", left - 0.35, socketZ(tray, true) + 0.14);
    g.fillText("PENSION", left - 0.35, socketZ(tray, false) + 0.14);
  }

  // The database, and the sources.
  g.textAlign = "center";
  g.fillStyle = INK;
  g.font = `700 0.34px ${f.mono}`;
  g.fillText("THE DATABASE", DB.x, DB.z + DB.base.r + 1.15);
  g.textAlign = "left";
  g.fillStyle = MUTED;
  g.font = `500 0.32px ${f.mono}`;
  g.fillText(`DATA: ${RATES.sources.join(", ").toUpperCase()}`, BOARD.x0 + 2.2, ROWS.source);
  g.textAlign = "right";
  g.fillText(`MYSQL · ${RATES.tables} TABLES · ONE STORED FUNCTION, ${RATES.fn}`, BOARD.x1 - 2.2, ROWS.source);
}

/* ---------------------------------------------------------------- a 13F filing card */

/** A filing card's face: "13F", its quarter, and a few ruled lines (a form, not data). */
export function paintCard(c: HTMLCanvasElement, quarter: string, f: Fonts | null, ppc: number) {
  const g = pen(c);
  g.setTransform(ppc, 0, 0, ppc, 0, 0);
  g.fillStyle = "#fbf8f1";
  g.fillRect(0, 0, CARD.w, CARD.d);
  g.fillStyle = INK;
  g.fillRect(0, 0, 0.16, CARD.d);
  g.fillStyle = RULE;
  for (let k = 0; k < 4; k++) g.fillRect(4.55, 0.42 + k * 0.29, 3.9 - ((k * 7) % 5) * 0.32, 0.07);
  if (f) {
    g.fillStyle = INK;
    g.textBaseline = "alphabetic";
    g.font = `850 0.74px ${f.display}`;
    g.fillText("13F", 0.42, 1.14);
    g.font = `700 0.4px ${f.mono}`;
    g.fillText(quarter.toUpperCase(), 2.1, 1.1);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  grain(g, c.width, c.height, 6, 13);
  return c;
}

export const cardCanvas = (ppc: number) => printCanvas(CARD.w, CARD.d, ppc);

/* ---------------------------------------------------------------- the pennant */

const PENNANT = { w: FLAG.len, h: FLAG.y1 - FLAG.y0 } as const;
export const flagCanvas = (ppc: number) => printCanvas(PENNANT.w, PENNANT.h, ppc);

/** The pennant: the quarter, large, and what happened in it. */
export function paintFlag(c: HTMLCanvasElement, f: Fonts | null, ppc: number) {
  const g = pen(c);
  g.setTransform(ppc, 0, 0, ppc, 0, 0);
  g.fillStyle = "#ffd21f";
  g.fillRect(0, 0, PENNANT.w, PENNANT.h);
  if (f) {
    g.fillStyle = INK;
    g.textBaseline = "alphabetic";
    fitText(g, RATES.yieldQuarter.toUpperCase(), 0.42, 1.28, 850, 0.98, f.display, PENNANT.w - 0.8);
    fitText(g, "2-YEAR YIELD ABOVE", 0.42, 2.0, 700, 0.34, f.mono, PENNANT.w - 0.8);
    fitText(g, "THE FED’S RATE", 0.42, 2.5, 700, 0.34, f.mono, PENNANT.w - 0.8);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  grain(g, c.width, c.height, 6, 22);
  return c;
}
