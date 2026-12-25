import { fitFont, make, setFont, spaced, spacedWidth, speckle } from "@/components/v4/chapters/index-box/index-paint";
import { fitLines } from "@/components/v4/desk/kit/text-fit";
import type { DeskFonts } from "@/components/v4/desk/paint";
import type { DeckEntry } from "@/components/v4/chapters/deck/deck-data";
import { CABINET, FILE, type FileDrawer } from "./cabinet-data";

/*
 * What is printed in the cabinet: the drawers' paper labels, and the index cards. A card's strip carries the
 * project's whole name, because that strip is all of it that shows while the cards stand behind one another; the
 * course, the number behind it and the finding are on the ruled part below, read once the card comes up.
 */

const INK = "#171717";
const STOCK = "#fbf8f1";
const SOFT = "#4b4943";
const RULE = "rgba(64, 112, 196, 0.30)";

/** Canvas pixels per centimetre of a label. */
const LABEL_PX = 48;

export function paintDrawerLabel(f: DeskFonts, d: FileDrawer, n: number) {
  const { w, h } = CABINET.label;
  const cm = (v: number) => v * LABEL_PX;
  const [cv, g] = make(cm(w), cm(h));
  g.fillStyle = STOCK;
  g.fillRect(0, 0, cv.width, cv.height);
  speckle(g, cv.width, cv.height, 211 + n * 17);
  // The count on the kind's colour, then its name.
  const box = cm(1.75);
  g.fillStyle = d.kind.color;
  g.fillRect(0, 0, box, cv.height);
  g.fillStyle = d.kind.ink;
  const count = String(d.rows.length);
  const size = fitFont(g, 900, count, cm(1.15), f.display, box - cm(0.3), "condensed");
  g.textAlign = "center";
  g.fillText(count, box / 2, cv.height / 2 + size * 0.36);
  g.textAlign = "left";
  g.fillStyle = INK;
  const name = d.name.toUpperCase();
  const px = fitFont(g, 900, name, cm(1.28), f.display, cv.width - box - cm(0.75), "condensed");
  g.fillText(name, box + cm(0.38), cv.height / 2 + px * 0.36);
  return cv;
}

/** A project's card. `px` is how many canvas pixels a centimetre gets (fewer on a phone). */
export function paintFileCard(f: DeskFonts, d: DeckEntry, row: number, drawer: FileDrawer, px: number) {
  const cm = (v: number) => v * px;
  const W = cm(FILE.w);
  const H = cm(FILE.h);
  const strip = cm(FILE.strip);
  const margin = cm(0.42);
  const [cv, g] = make(W, H);
  g.fillStyle = STOCK;
  g.fillRect(0, 0, cv.width, cv.height);
  speckle(g, cv.width, cv.height, 53 + row * 11);

  // The strip: the whole name and the card's number, on the kind's colour with the card's white edge round it.
  const rim = cm(0.1);
  g.fillStyle = drawer.kind.color;
  g.beginPath();
  g.roundRect(rim, rim, cv.width - 2 * rim, strip - rim, cm(0.1));
  g.fill();
  g.fillStyle = drawer.kind.ink;
  setFont(g, 700, cm(0.42), f.mono);
  const num = String(row + 1).padStart(2, "0");
  const numW = spacedWidth(g, num, cm(0.03));
  const mid = (strip + rim) / 2;
  spaced(g, num, W - margin - numW, mid + cm(0.15), cm(0.03));
  const name = d.print.title.toUpperCase();
  const room = W - 2 * margin - numW - cm(0.4);
  const one = fitLines(g, name, (size) => setFont(g, 900, size, f.display, "condensed"), cm(0.82), cm(0.46), room, 1);
  if (one.lines.length <= 1) {
    setFont(g, 900, one.px, f.display, "condensed");
    g.fillText(name, margin - cm(0.02), mid + one.px * 0.36);
  } else {
    // Too long for one line at a size worth reading: two, set close.
    const two = fitLines(g, name, (size) => setFont(g, 900, size, f.display, "condensed"), cm(0.52), cm(0.34), room, 2);
    setFont(g, 900, two.px, f.display, "condensed");
    const step = two.px * 0.98;
    const top = mid - (step * (two.lines.length - 1)) / 2;
    two.lines.slice(0, 2).forEach((line, i) => g.fillText(line, margin - cm(0.02), top + i * step + two.px * 0.36));
  }

  // Under it the course or team, and the number behind the finding.
  g.fillStyle = SOFT;
  const under = strip + cm(0.52);
  setFont(g, 600, cm(0.31), f.mono);
  const from = d.print.kicker;
  spaced(g, from, margin, under, cm(0.02));
  const stat = d.stat ? d.stat.toUpperCase() : "";
  if (stat) {
    const left = W - 2 * margin - spacedWidth(g, from, cm(0.02)) - cm(0.5);
    let w = spacedWidth(g, stat, cm(0.02));
    if (w > left) {
      setFont(g, 600, cm(0.31) * Math.max(0.72, left / w), f.mono);
      w = spacedWidth(g, stat, cm(0.02));
    }
    if (w <= left + 1) spaced(g, stat, W - margin - w, under, cm(0.02));
  }

  // The finding, on the ruled lines.
  const lineGap = cm(0.76);
  const rule = under + cm(0.2);
  g.fillStyle = RULE;
  for (let i = 1; rule + i * lineGap < H - cm(0.2); i++) g.fillRect(0, rule + i * lineGap, W, Math.max(1, cm(0.022)));
  const body = fitLines(g, d.entry.title, (size) => setFont(g, 650, size, f.display, "semi-condensed"), cm(0.64), cm(0.44), W - 2 * margin, 3);
  g.fillStyle = INK;
  setFont(g, 650, body.px, f.display, "semi-condensed");
  body.lines.slice(0, 3).forEach((line, i) => g.fillText(line, margin, rule + (i + 1) * lineGap - cm(0.14)));
  return cv;
}
