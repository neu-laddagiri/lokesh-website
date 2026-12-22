import type { DeskFonts } from "@/components/v4/desk/paint";
import { BACK, RANKS, SUITS, faceIndex, type Rank, type Suit } from "@/lib/v5/cardedge";
import { BOARD, CARD } from "./layout";

/*
 * Everything printed on the model, painted at runtime: card faces (rank and suit, no maker's name), the card back,
 * the felt's lines, the rule's scale and the chips' labels. Sizes are in centimetres of the real object.
 */

const RED = "#c8231c";
const INK = "#17171a";
const PAPER = "#fbfaf6";

/* ---------------------------------------------------------------- suits */

/** Traces a suit symbol in a unit box centred on the origin (y down). */
function suitPath(g: CanvasRenderingContext2D, suit: Suit) {
  g.beginPath();
  if (suit === "hearts") {
    g.moveTo(0, 0.45);
    g.bezierCurveTo(-0.06, 0.36, -0.5, 0.08, -0.5, -0.16);
    g.bezierCurveTo(-0.5, -0.36, -0.36, -0.47, -0.23, -0.47);
    g.bezierCurveTo(-0.1, -0.47, -0.02, -0.39, 0, -0.29);
    g.bezierCurveTo(0.02, -0.39, 0.1, -0.47, 0.23, -0.47);
    g.bezierCurveTo(0.36, -0.47, 0.5, -0.36, 0.5, -0.16);
    g.bezierCurveTo(0.5, 0.08, 0.06, 0.36, 0, 0.45);
  } else if (suit === "diamonds") {
    g.moveTo(0, -0.5);
    g.quadraticCurveTo(0.17, -0.23, 0.38, 0);
    g.quadraticCurveTo(0.17, 0.23, 0, 0.5);
    g.quadraticCurveTo(-0.17, 0.23, -0.38, 0);
    g.quadraticCurveTo(-0.17, -0.23, 0, -0.5);
  } else if (suit === "spades") {
    g.moveTo(0, -0.5);
    g.bezierCurveTo(0.06, -0.4, 0.5, -0.14, 0.5, 0.1);
    g.bezierCurveTo(0.5, 0.29, 0.36, 0.38, 0.23, 0.38);
    g.bezierCurveTo(0.13, 0.38, 0.06, 0.33, 0.03, 0.26);
    g.quadraticCurveTo(0.06, 0.42, 0.17, 0.5);
    g.lineTo(-0.17, 0.5);
    g.quadraticCurveTo(-0.06, 0.42, -0.03, 0.26);
    g.bezierCurveTo(-0.06, 0.33, -0.13, 0.38, -0.23, 0.38);
    g.bezierCurveTo(-0.36, 0.38, -0.5, 0.29, -0.5, 0.1);
    g.bezierCurveTo(-0.5, -0.14, -0.06, -0.4, 0, -0.5);
  } else {
    for (const [x, y, r] of [
      [0, -0.24, 0.21],
      [-0.235, 0.07, 0.21],
      [0.235, 0.07, 0.21],
      [0, 0.02, 0.12],
    ]) {
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, Math.PI * 2);
    }
    g.moveTo(-0.045, 0.04);
    g.quadraticCurveTo(-0.05, 0.38, -0.17, 0.5);
    g.lineTo(0.17, 0.5);
    g.quadraticCurveTo(0.05, 0.38, 0.045, 0.04);
    g.closePath();
  }
}

function pip(g: CanvasRenderingContext2D, suit: Suit, x: number, y: number, size: number, down = false) {
  g.save();
  g.translate(x, y);
  if (down) g.rotate(Math.PI);
  g.scale(size, size);
  suitPath(g, suit);
  g.fill();
  g.restore();
}

/* ---------------------------------------------------------------- card faces */

/** Pip positions for 2 to 10: column (-1 left, 0 middle, 1 right) and row (0 top to 1 bottom). */
const PIPS: Record<string, readonly (readonly [number, number])[]> = {
  "2": [[0, 0], [0, 1]],
  "3": [[0, 0], [0, 0.5], [0, 1]],
  "4": [[-1, 0], [1, 0], [-1, 1], [1, 1]],
  "5": [[-1, 0], [1, 0], [0, 0.5], [-1, 1], [1, 1]],
  "6": [[-1, 0], [1, 0], [-1, 0.5], [1, 0.5], [-1, 1], [1, 1]],
  "7": [[-1, 0], [1, 0], [0, 0.25], [-1, 0.5], [1, 0.5], [-1, 1], [1, 1]],
  "8": [[-1, 0], [1, 0], [0, 0.25], [-1, 0.5], [1, 0.5], [0, 0.75], [-1, 1], [1, 1]],
  "9": [[-1, 0], [1, 0], [-1, 1 / 3], [1, 1 / 3], [0, 0.5], [-1, 2 / 3], [1, 2 / 3], [-1, 1], [1, 1]],
  "10": [[-1, 0], [1, 0], [0, 1 / 6], [-1, 1 / 3], [1, 1 / 3], [-1, 2 / 3], [1, 2 / 3], [0, 5 / 6], [-1, 1], [1, 1]],
};

/** A card face in a w x h px box at the origin (the card's top up). */
function face(g: CanvasRenderingContext2D, fonts: DeskFonts, rank: Rank, suit: Suit, w: number, h: number) {
  const s = w / CARD.w; // px per cm
  const color = suit === "hearts" || suit === "diamonds" ? RED : INK;
  g.fillStyle = PAPER;
  g.fillRect(0, 0, w, h);
  g.fillStyle = color;

  // Corner indexes: rank over suit, top left and (turned) bottom right.
  const index = () => {
    const size = 0.92 * s;
    g.font = `800 ${size}px ${fonts.display}`;
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    const tw = g.measureText(rank).width;
    const fit = Math.min(1, (0.98 * s) / tw);
    g.save();
    g.translate(0.62 * s, 1.16 * s);
    g.scale(fit, 1);
    g.fillText(rank, 0, 0);
    g.restore();
    pip(g, suit, 0.62 * s, 1.68 * s, 0.6 * s);
  };
  index();
  g.save();
  g.translate(w, h);
  g.rotate(Math.PI);
  index();
  g.restore();

  if (rank === "A") {
    pip(g, suit, w / 2, h / 2, 2.5 * s);
    return;
  }
  const layout = PIPS[rank];
  if (layout) {
    const cols = [1.86 * s, w / 2, w - 1.86 * s];
    const top = 1.72 * s;
    const bottom = h - 1.72 * s;
    for (const [c, r] of layout) pip(g, suit, cols[c + 1], top + (bottom - top) * r, 1.3 * s, r > 0.5);
    return;
  }
  // J, Q, K: a framed panel with the letter, no court figure.
  const x0 = 1.3 * s;
  const y0 = 1.42 * s;
  const pw = w - 2 * x0;
  const ph = h - 2 * y0;
  g.save();
  g.globalAlpha = 0.07;
  g.fillRect(x0, y0, pw, ph);
  g.restore();
  g.strokeStyle = color;
  g.lineWidth = 0.06 * s;
  g.strokeRect(x0, y0, pw, ph);
  g.lineWidth = 0.025 * s;
  g.strokeRect(x0 + 0.14 * s, y0 + 0.14 * s, pw - 0.28 * s, ph - 0.28 * s);
  g.font = `900 ${3.6 * s}px ${fonts.display}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(rank, w / 2, h / 2 + 0.15 * s);
  pip(g, suit, x0 + 0.62 * s, y0 + 0.66 * s, 0.75 * s);
  pip(g, suit, w - x0 - 0.62 * s, h - y0 - 0.66 * s, 0.75 * s, true);
}

/** The back: a white border round a blue field with a fine lattice and an inner rule. */
function back(g: CanvasRenderingContext2D, w: number, h: number) {
  const s = w / CARD.w;
  g.fillStyle = PAPER;
  g.fillRect(0, 0, w, h);
  const b = 0.34 * s;
  g.fillStyle = "#1f56c3";
  g.fillRect(b, b, w - 2 * b, h - 2 * b);
  g.save();
  g.beginPath();
  g.rect(b, b, w - 2 * b, h - 2 * b);
  g.clip();
  g.strokeStyle = "rgba(255,255,255,0.22)";
  g.lineWidth = Math.max(1, 0.035 * s);
  const step = 0.3 * s;
  for (let d = -h; d < w + h; d += step) {
    g.beginPath();
    g.moveTo(d, 0);
    g.lineTo(d + h, h);
    g.moveTo(d + h, 0);
    g.lineTo(d, h);
    g.stroke();
  }
  g.restore();
  g.strokeStyle = "rgba(255,255,255,0.75)";
  g.lineWidth = Math.max(1, 0.045 * s);
  const i = b + 0.2 * s;
  g.strokeRect(i, i, w - 2 * i, h - 2 * i);
}

/** The back on its own (for the cards' backs and the shoe's front card). */
export function paintBack(density = 1) {
  const c = document.createElement("canvas");
  c.width = Math.round(220 * density);
  c.height = Math.round((c.width * CARD.h) / CARD.w);
  back(c.getContext("2d")!, c.width, c.height);
  return c;
}

/** The face atlas: 8 columns by 7 rows of cards, suit by suit (SUITS order), ace to king, then the back at 52. */
export const ATLAS = { cols: 8, rows: 7 } as const;

export async function paintAtlas(fonts: DeskFonts, density: number, pause: () => Promise<void>) {
  const w = Math.round(200 * density);
  const h = Math.round((w * CARD.h) / CARD.w);
  const c = document.createElement("canvas");
  c.width = w * ATLAS.cols;
  c.height = h * ATLAS.rows;
  const g = c.getContext("2d")!;
  g.fillStyle = PAPER;
  g.fillRect(0, 0, c.width, c.height);
  const at = (i: number, draw: () => void) => {
    g.save();
    g.translate((i % ATLAS.cols) * w, Math.floor(i / ATLAS.cols) * h);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    draw();
    g.restore();
  };
  // A suit per task: on a slow phone the whole deck in one go is a long task.
  for (const suit of SUITS) {
    for (const rank of RANKS) at(faceIndex({ rank, suit }), () => face(g, fonts, rank, suit, w, h));
    await pause();
  }
  at(BACK, () => back(g, w, h));
  return c;
}

/* ---------------------------------------------------------------- the felt */

export const FELT = { w: 70, d: 42 } as const;

/** The playing surface: green baize with a little texture, the betting line, and the board's five card spots. */
export function paintFelt(density = 1) {
  const s = 24 * density;
  const c = document.createElement("canvas");
  c.width = Math.round(FELT.w * s);
  c.height = Math.round(FELT.d * s);
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(c.width / 2, c.height * 0.45, c.height * 0.1, c.width / 2, c.height / 2, c.width * 0.62);
  grad.addColorStop(0, "#22654b");
  grad.addColorStop(1, "#1a4e3b");
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  // Nap: short random fibres, light and dark, on a small tile repeated over the cloth (a fixed seed: the same
  // cloth every visit).
  const tile = document.createElement("canvas");
  tile.width = tile.height = 128;
  const tg = tile.getContext("2d")!;
  let seed = 7;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  tg.lineWidth = Math.max(0.6, density * 0.9);
  for (let i = 0; i < 1800; i++) {
    const x = rnd() * 128;
    const y = rnd() * 128;
    const a = rnd() * Math.PI;
    const l = (0.6 + rnd()) * Math.max(1, density * 2);
    tg.strokeStyle = rnd() < 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.08)";
    tg.beginPath();
    tg.moveTo(x, y);
    tg.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    tg.stroke();
  }
  g.fillStyle = g.createPattern(tile, "repeat")!;
  g.fillRect(0, 0, c.width, c.height);
  const line = "rgba(236, 228, 198, 0.4)";
  // Felt x runs -35..35 (left to right), z -21 (dealer, top) .. 21 (player, bottom).
  const X = (x: number) => (x + FELT.w / 2) * s;
  const Z = (z: number) => (z + FELT.d / 2) * s;
  const rr = (x0: number, y0: number, x1: number, y1: number, r: number) => {
    g.beginPath();
    g.roundRect(x0, y0, x1 - x0, y1 - y0, r);
  };
  g.strokeStyle = line;
  g.lineWidth = 0.1 * s;
  rr(X(-31), Z(-17.5), X(31), Z(17.5), 3.2 * s);
  g.stroke();
  g.lineWidth = 0.07 * s;
  for (const x of BOARD.x) {
    rr(X(x - CARD.w / 2 - 0.3), Z(BOARD.z - CARD.h / 2 - 0.3), X(x + CARD.w / 2 + 0.3), Z(BOARD.z + CARD.h / 2 + 0.3), 0.55 * s);
    g.stroke();
  }
  return c;
}

/* ---------------------------------------------------------------- the rule */

export const RULE_PRINT = { l: 60, w: 2.8, zero: 2, span: 56 } as const;

/**
 * The rule's top, as the player sees it: a groove along the far half where the interval's band rides, and the
 * scale along the near half: a tick every 1%, longer every 5%, figures every 10%, from 0% to 100%.
 */
export function paintRule(fonts: DeskFonts, density = 1) {
  const s = 40 * density;
  const c = document.createElement("canvas");
  c.width = Math.round(RULE_PRINT.l * s);
  c.height = Math.round(RULE_PRINT.w * s);
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, "#c3c7cc");
  grad.addColorStop(1, "#d6d9dd");
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  // Brushed steel: fine lengthwise lines.
  let seed = 11;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < c.height * 1.5; i++) {
    g.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.05)";
    g.fillRect(rnd() * c.width * 0.3, rnd() * c.height, c.width * (0.3 + rnd() * 0.7), Math.max(1, density));
  }
  // The groove: the far half, a little darker, with an edge line.
  const mid = 1.4 * s;
  g.fillStyle = "rgba(60, 66, 74, 0.32)";
  g.fillRect(0, 0.12 * s, c.width, mid - 0.2 * s);
  g.fillStyle = "rgba(20, 22, 26, 0.55)";
  g.fillRect(0, mid - 0.1 * s, c.width, Math.max(1, 0.03 * s));
  // Ticks and figures.
  const X = (p: number) => (RULE_PRINT.zero + RULE_PRINT.span * p) * s;
  g.fillStyle = INK;
  for (let i = 0; i <= 100; i++) {
    const len = i % 10 === 0 ? 0.62 : i % 5 === 0 ? 0.44 : 0.26;
    const tw = Math.max(1, (i % 10 === 0 ? 0.05 : 0.035) * s);
    g.fillRect(X(i / 100) - tw / 2, mid - 0.07 * s, tw, len * s);
  }
  g.font = `600 ${0.5 * s}px ${fonts.mono}`;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  for (let i = 0; i <= 100; i += 10) g.fillText(`${i}%`, X(i / 100), c.height - 0.32 * s);
  return c;
}

/* ---------------------------------------------------------------- the chips */

/** A $5 chip's label: a cream disc with a red ring and the value. */
export function paintInlay(fonts: DeskFonts, size = 256) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const r = size / 2;
  g.fillStyle = "#f3ede0";
  g.fillRect(0, 0, size, size);
  g.strokeStyle = RED;
  g.lineWidth = size * 0.035;
  g.beginPath();
  g.arc(r, r, r * 0.86, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = size * 0.012;
  g.beginPath();
  g.arc(r, r, r * 0.76, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = RED;
  g.font = `900 ${size * 0.5}px ${fonts.display}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("$5", r, r * 1.04);
  return c;
}
