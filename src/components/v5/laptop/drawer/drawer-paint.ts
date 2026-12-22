import { CARD, GUIDE } from "@/components/v4/chapters/index-box/index-data";
import {
  PX,
  fitFont,
  make,
  setFont,
  spaced,
  spacedWidth,
  speckle,
  wrap,
} from "@/components/v4/chapters/index-box/index-paint";
import type { DeskFonts } from "@/components/v4/desk/paint";
import type { DeckEntry } from "@/components/v4/chapters/deck/deck-data";
import type { DrawerKind } from "./drawer-data";

/*
 * The drawer's printed faces, in the index box's paper: a project card is its name on the tab and the face, the
 * finding as its headline on the ruled lines, and its kind and number at the foot. A divider is its kind, how many
 * projects stand behind it, and their names. Each canvas covers the whole front, tab included, at PX per cm.
 */

const INK = "#171717";
const STOCK = "#fbf8f1";
const RED_RULE = "rgba(206, 62, 58, 0.62)";
const BLUE_RULE = "rgba(64, 112, 196, 0.30)";
const cm = (v: number) => v * PX;

/** Lines of `text` at the largest size up to `start` that fits `maxLines` lines in `maxW`. */
function fitLines(g: CanvasRenderingContext2D, text: string, weight: number, family: string, start: number, min: number, maxW: number, maxLines: number) {
  for (let px = start; px >= min; px -= 1) {
    setFont(g, weight, px, family, "semi-condensed");
    const lines = wrap(g, text, maxW);
    if (lines.length <= maxLines) return { lines, px };
  }
  setFont(g, weight, min, family, "semi-condensed");
  const lines = wrap(g, text, maxW);
  if (lines.length > maxLines) {
    const cut = lines.slice(0, maxLines);
    cut[maxLines - 1] = `${cut[maxLines - 1].replace(/[\s,.;:]+\S*$/, "")}...`;
    return { lines: cut, px: min };
  }
  return { lines, px: min };
}

export function paintProjectCard(f: DeskFonts, d: DeckEntry, n: number, total: number, kind: DrawerKind, tabX: number, tab: string) {
  const W = cm(CARD.w);
  const tabH = cm(CARD.tab.h);
  const H = cm(CARD.h + CARD.tab.h);
  const [cv, g] = make(W, H);
  g.fillStyle = STOCK;
  g.fillRect(0, 0, cv.width, cv.height);
  speckle(g, cv.width, cv.height, 53 + n * 11);

  // Tab: the kind's colour dot and the short name.
  const tx = cm(tabX + CARD.w / 2);
  const room = cm(CARD.tab.w - 0.42);
  g.fillStyle = INK;
  const size = fitFont(g, 800, tab, cm(0.6), f.display, room - cm(0.42), "condensed");
  const tw = g.measureText(tab).width;
  const left = tx - (tw + cm(0.42)) / 2;
  const base = tabH - cm(0.27);
  g.fillStyle = kind.color;
  g.beginPath();
  g.arc(left + cm(0.13), base - size * 0.36, cm(0.13), 0, Math.PI * 2);
  g.fill();
  g.fillStyle = INK;
  g.fillText(tab, left + cm(0.42), base);

  // Face: the name, as large as two lines allow.
  const y0 = tabH;
  const margin = cm(0.5);
  const nameW = W - 2 * margin - cm(2.2);
  const name = fitLines(g, d.print.title.toUpperCase(), 900, f.display, cm(0.92), cm(0.5), nameW, 2);
  g.fillStyle = INK;
  setFont(g, 900, name.px, f.display, "condensed");
  const nameTop = y0 + cm(0.4);
  name.lines.forEach((line, i) => g.fillText(line, margin - cm(0.03), nameTop + name.px * (0.86 + i * 0.94)));
  const nameBottom = nameTop + name.px * (0.86 + (name.lines.length - 1) * 0.94);

  // Top right: the project's number, and the kind's colour as a filing sticker.
  setFont(g, 600, cm(0.3), f.mono);
  const num = `${String(n + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
  spaced(g, num, W - margin - spacedWidth(g, num, cm(0.03)), y0 + cm(0.66), cm(0.03));
  g.fillStyle = kind.color;
  g.fillRect(W - margin - cm(1.3), y0 + cm(0.9), cm(1.3), cm(0.24));

  // The kicker (course or team), then the rules.
  g.fillStyle = "#4b4943";
  setFont(g, 600, cm(0.27), f.mono);
  const kickerY = nameBottom + cm(0.5);
  spaced(g, d.print.kicker.toUpperCase(), margin, kickerY, cm(0.026));
  const ruleY = kickerY + cm(0.3);
  g.fillStyle = RED_RULE;
  g.fillRect(0, ruleY, W, Math.max(2, cm(0.03)));
  g.fillStyle = BLUE_RULE;
  const lineGap = cm(0.6);
  for (let y = ruleY + lineGap; y < cv.height - cm(0.25); y += lineGap) g.fillRect(0, y, W, Math.max(2, cm(0.025)));

  // The finding, on the ruled lines.
  const footY = cv.height - cm(0.42);
  const linesFit = Math.max(1, Math.floor((footY - cm(0.55) - ruleY) / lineGap));
  const body = fitLines(g, d.entry.title, 600, f.display, cm(0.44), cm(0.34), W - 2 * margin, Math.min(3, linesFit));
  g.fillStyle = INK;
  setFont(g, 600, body.px, f.display, "semi-condensed");
  body.lines.forEach((line, i) => g.fillText(line, margin, ruleY + lineGap * (i + 1) - cm(0.12)));

  // Foot: the kind, and the number behind it (or what the app is).
  g.fillStyle = "#4b4943";
  setFont(g, 600, cm(0.27), f.mono);
  spaced(g, kind.label.toUpperCase(), margin, footY, cm(0.026));
  const right = d.stat ? d.stat.toUpperCase() : "OPEN IT";
  setFont(g, 600, cm(0.27), f.mono);
  let rw = spacedWidth(g, right, cm(0.026));
  const maxR = W - 2 * margin - spacedWidth(g, kind.label.toUpperCase(), cm(0.026)) - cm(0.6);
  if (rw > maxR) {
    setFont(g, 600, cm(0.27) * (maxR / rw), f.mono);
    rw = spacedWidth(g, right, cm(0.026));
  }
  spaced(g, right, W - margin - rw, footY, cm(0.026));
  return cv;
}

export function paintKindGuide(f: DeskFonts, kind: DrawerKind, k: number, kinds: number, names: readonly string[]) {
  const W = cm(GUIDE.w);
  const tabH = cm(GUIDE.tab.h);
  const H = cm(GUIDE.h + GUIDE.tab.h);
  const [cv, g] = make(W, H);
  g.fillStyle = kind.color;
  g.fillRect(0, 0, cv.width, cv.height);
  speckle(g, cv.width, cv.height, 97 + k * 13, 1.6);

  g.fillStyle = kind.ink;
  const tx = cm(kind.tabX + GUIDE.w / 2);
  fitFont(g, 900, kind.tab, cm(0.8), f.display, cm(GUIDE.tab.w - 0.3), "condensed");
  g.textAlign = "center";
  g.fillText(kind.tab, tx, tabH - cm(0.35));
  g.textAlign = "left";

  const y0 = tabH;
  const margin = cm(0.5);
  const title = kind.label.toUpperCase();
  fitFont(g, 900, title, cm(1.3), f.display, cm(9.6), "condensed");
  g.fillText(title, margin - cm(0.05), y0 + cm(1.4));

  setFont(g, 600, cm(0.3), f.mono);
  const which = `KIND ${k + 1} OF ${kinds}`;
  spaced(g, which, W - margin - spacedWidth(g, which, cm(0.03)), y0 + cm(0.66), cm(0.03));

  const n = kind.cards.length;
  const count = `${n} ${n === 1 ? "PROJECT" : "PROJECTS"}`;
  fitFont(g, 800, count, cm(0.62), f.display, W - 2 * margin, "semi-condensed");
  g.fillText(count, margin, y0 + cm(2.4));

  g.globalAlpha = 0.45;
  g.fillRect(margin, y0 + cm(2.8), W - 2 * margin, Math.max(2, cm(0.03)));
  g.globalAlpha = 1;

  setFont(g, 600, cm(0.32), f.mono);
  let x = margin;
  let y = y0 + cm(3.5);
  for (const name of names) {
    const w = spacedWidth(g, name, cm(0.02));
    if (x + w > W - margin) {
      x = margin;
      y += cm(0.56);
    }
    if (y > H - cm(0.4)) break;
    spaced(g, name, x, y, cm(0.02));
    x += w + cm(0.5);
  }
  return cv;
}
