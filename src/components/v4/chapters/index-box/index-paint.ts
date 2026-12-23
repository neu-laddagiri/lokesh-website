import { fitText } from "../../desk/kit/text-fit";
import type { DeskFonts } from "../../desk/paint";
import { CARD, GUIDE, type IxCourse, type IxTerm } from "./index-data";
import { pen } from "@/components/v4/desk/kit/pen";

/**
 * Canvas painters for the index box's printed surfaces. Each canvas covers
 * an item's whole front, tab included, at PX pixels per centimetre, laid out
 * left to right as you face the card. Every word printed is a fact from the
 * site's data or a plain label; the rules and grain are decoration.
 */

export const PX = 64;

const INK = "#171717";
const STOCK = "#fbf8f1";
const RED_RULE = "rgba(206, 62, 58, 0.62)";
const BLUE_RULE = "rgba(64, 112, 196, 0.30)";

export function make(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  const g = pen(c);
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

/** Set a face; condensed widths come from Archivo's width axis where the browser supports it. */
export function setFont(g: CanvasRenderingContext2D, weight: number, px: number, family: string, stretch: CanvasFontStretch = "normal") {
  g.font = `${weight} ${px}px ${family}`;
  if ("fontStretch" in g) g.fontStretch = stretch;
}

/** Shrink the size until the text fits. Returns the size used. */
export function fitFont(
  g: CanvasRenderingContext2D,
  weight: number,
  text: string,
  start: number,
  family: string,
  maxW: number,
  stretch: CanvasFontStretch = "normal",
) {
  return fitText(g, text, (px) => setFont(g, weight, px, family, stretch), start, maxW, 1);
}

export function spaced(g: CanvasRenderingContext2D, text: string, x: number, y: number, tracking: number) {
  let cx = x;
  for (const ch of text) {
    g.fillText(ch, cx, y);
    cx += g.measureText(ch).width + tracking;
  }
  return cx;
}

export function spacedWidth(g: CanvasRenderingContext2D, text: string, tracking: number) {
  let w = 0;
  for (const ch of text) w += g.measureText(ch).width + tracking;
  return w - tracking;
}

let grainTile: HTMLCanvasElement | null = null;
/** A small tile of paper speckle, drawn once and laid over every card. */
function grain() {
  if (grainTile) return grainTile;
  const [c, g] = make(160, 160);
  const img = g.createImageData(c.width, c.height);
  const r = rng(17);
  for (let i = 0; i < img.data.length; i += 4) {
    const dark = r() > 0.5;
    const v = dark ? 60 : 255;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = dark ? 40 : 250;
    img.data[i + 3] = 6 + r() * 16;
  }
  g.putImageData(img, 0, 0);
  grainTile = c;
  return c;
}

export function speckle(g: CanvasRenderingContext2D, w: number, h: number, seed: number, strength = 1) {
  const r = rng(seed);
  g.save();
  g.globalAlpha = strength;
  const pat = g.createPattern(grain(), "repeat")!;
  pat.setTransform(new DOMMatrix().translate(r() * 160, r() * 160));
  g.fillStyle = pat;
  g.fillRect(0, 0, w, h);
  // A few longer fibres, as in real card stock.
  g.globalAlpha = 0.05 * strength;
  g.strokeStyle = "#6d6150";
  g.lineWidth = 1;
  for (let i = 0; i < (w * h) / 9000; i++) {
    const x = r() * w;
    const y = r() * h;
    const a = r() * Math.PI;
    const l = 4 + r() * 12;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  g.restore();
}

/** Words to lines within a width. */
export function wrap(g: CanvasRenderingContext2D, text: string, maxW: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

const cm = (v: number) => v * PX;

/** A course card: its code on the tab, then code, title, term, subject, and documents on the face. */
export function paintCard(f: DeskFonts, c: IxCourse, t: IxTerm) {
  const W = cm(CARD.w);
  const tabH = cm(CARD.tab.h);
  const H = cm(CARD.h + CARD.tab.h);
  const [cv, g] = make(W, H);
  g.fillStyle = STOCK;
  g.fillRect(0, 0, cv.width, cv.height);
  speckle(g, cv.width, cv.height, 31 + c.index * 7);

  // Tab: a colour dot and the code, as large as the tab allows.
  const tx = cm(c.tab + CARD.w / 2);
  const room = cm(CARD.tab.w - 0.42);
  g.fillStyle = INK;
  const size = fitFont(g, 800, c.code, cm(0.64), f.display, room - cm(0.42), "condensed");
  const codeW = g.measureText(c.code).width;
  const left = tx - (codeW + cm(0.42)) / 2;
  const base = tabH - cm(0.27);
  g.fillStyle = c.color;
  g.beginPath();
  g.arc(left + cm(0.13), base - size * 0.36, cm(0.13), 0, Math.PI * 2);
  g.fill();
  g.fillStyle = INK;
  g.fillText(c.code, left + cm(0.42), base);

  // Face.
  const y0 = tabH;
  const margin = cm(0.5);
  const ruleY = y0 + cm(1.62);
  g.fillStyle = INK;
  fitFont(g, 900, c.code, cm(1.08), f.display, cm(7.4), "condensed");
  g.fillText(c.code, margin - cm(0.04), y0 + cm(1.3));

  // Term and the course's colour, top right, like a filing sticker.
  setFont(g, 600, cm(0.3), f.mono);
  const term = t.label.toUpperCase();
  const termW = spacedWidth(g, term, cm(0.03));
  spaced(g, term, W - margin - termW, y0 + cm(0.66), cm(0.03));
  g.fillStyle = c.color;
  g.fillRect(W - margin - cm(1.3), y0 + cm(0.9), cm(1.3), cm(0.24));

  // Rules: the red header line, then blue lines.
  g.fillStyle = RED_RULE;
  g.fillRect(0, ruleY, W, Math.max(2, cm(0.03)));
  g.fillStyle = BLUE_RULE;
  const lineGap = cm(0.64);
  for (let y = ruleY + lineGap; y < cv.height - cm(0.25); y += lineGap) g.fillRect(0, y, W, Math.max(2, cm(0.025)));

  // Title, written on the first two lines.
  g.fillStyle = INK;
  setFont(g, 650, cm(0.5), f.display);
  let lines = wrap(g, c.title, W - 2 * margin);
  if (lines.length > 2) {
    fitFont(g, 650, c.title, cm(0.5), f.display, (W - 2 * margin) * 2 - cm(1), "semi-condensed");
    lines = wrap(g, c.title, W - 2 * margin).slice(0, 2);
  }
  lines.forEach((line, i) => g.fillText(line, margin, ruleY + lineGap * (i + 1) - cm(0.13)));

  // Footer: subject group and documents.
  const footY = cv.height - cm(0.42);
  g.fillStyle = "#4b4943";
  setFont(g, 600, cm(0.28), f.mono);
  spaced(g, c.groupLabel.toUpperCase(), margin, footY, cm(0.028));
  if (c.docs > 0) {
    const docs = `${c.docs} ${c.docs === 1 ? "DOCUMENT" : "DOCUMENTS"}`;
    const dw = spacedWidth(g, docs, cm(0.028));
    spaced(g, docs, W - margin - dw, footY, cm(0.028));
  }
  return cv;
}

/**
 * A term guide: the short term on the tab; the term, its counts, dates, and
 * codes on the face. `face: false` prints the tab alone, for a divider that
 * only shows its edge (under a card on a course page).
 */
export function paintGuide(f: DeskFonts, t: IxTerm, total: number, face = true) {
  const W = cm(GUIDE.w);
  const tabH = cm(GUIDE.tab.h);
  const H = cm(GUIDE.h + GUIDE.tab.h);
  const [cv, g] = make(W, H);
  g.fillStyle = t.color;
  g.fillRect(0, 0, cv.width, cv.height);
  // Pressboard: denser speckle than card stock.
  speckle(g, cv.width, cv.height, 91 + t.index * 13, 1.6);

  const ink = t.ink;
  g.fillStyle = ink;
  const tx = cm(t.tab + GUIDE.w / 2);
  fitFont(g, 900, t.short, cm(0.86), f.display, cm(GUIDE.tab.w - 0.3), "condensed");
  g.textAlign = "center";
  g.fillText(t.short, tx, tabH - cm(0.33));
  g.textAlign = "left";
  if (!face) return cv;

  const y0 = tabH;
  const margin = cm(0.5);
  fitFont(g, 900, t.label.toUpperCase(), cm(1.5), f.display, cm(8.8), "condensed");
  g.fillText(t.label.toUpperCase(), margin - cm(0.05), y0 + cm(1.45));

  setFont(g, 600, cm(0.3), f.mono);
  const which = `TERM ${t.index + 1} OF ${total}`;
  spaced(g, which, W - margin - spacedWidth(g, which, cm(0.03)), y0 + cm(0.66), cm(0.03));

  const n = t.courses.length;
  const counts = `${n} ${n === 1 ? "COURSE" : "COURSES"} / ${t.docs} ${t.docs === 1 ? "DOCUMENT" : "DOCUMENTS"}`;
  fitFont(g, 800, counts, cm(0.62), f.display, W - 2 * margin, "semi-condensed");
  g.fillText(counts, margin, y0 + cm(2.5));

  setFont(g, 600, cm(0.3), f.mono);
  spaced(g, t.period.toUpperCase(), margin, y0 + cm(3.2), cm(0.03));

  g.globalAlpha = 0.45;
  g.fillRect(margin, y0 + cm(3.62), W - 2 * margin, Math.max(2, cm(0.03)));
  g.globalAlpha = 1;

  setFont(g, 600, cm(0.36), f.mono);
  let x = margin;
  let y = y0 + cm(4.32);
  for (const c of t.courses) {
    const w = spacedWidth(g, c.code, cm(0.02));
    if (x + w > W - margin) {
      x = margin;
      y += cm(0.62);
    }
    spaced(g, c.code, x, y, cm(0.02));
    x += w + cm(0.62);
  }
  return cv;
}

/** The paper label in the box's front holder, 100 px per cm. */
export function paintLabel(f: DeskFonts, title: string, span: string, w: number, h: number) {
  const P = 100;
  const [cv, g] = make(w * P, h * P);
  g.fillStyle = "#f4efe2";
  g.fillRect(0, 0, cv.width, cv.height);
  speckle(g, cv.width, cv.height, 7);
  g.fillStyle = INK;
  const T = title.toUpperCase();
  fitFont(g, 900, T, 0.62 * P, f.display, cv.width - 0.5 * P, "condensed");
  const tw = g.measureText(T).width;
  g.fillText(T, (cv.width - tw) / 2, 0.66 * P);
  g.fillStyle = "#4d4a43";
  setFont(g, 600, 0.17 * P, f.mono);
  const S = span.toUpperCase();
  const sw = spacedWidth(g, S, 0.018 * P);
  spaced(g, S, (cv.width - sw) / 2, 0.95 * P, 0.018 * P);
  return cv;
}

/** Fine grey noise for the powder coat's orange peel, tiles seamlessly. */
export function paintPeel() {
  const [c, g] = make(128, 128);
  const img = g.createImageData(c.width, c.height);
  const r = rng(5);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 118 + r() * 20;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // Soften into gentle dimples.
  g.filter = "blur(1.4px)";
  g.drawImage(c, 0, 0);
  g.filter = "none";
  return c;
}
