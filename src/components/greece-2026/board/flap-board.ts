import type { DeskFonts } from "@/components/v4/desk/paint";

/*
 * A split-flap display, drawn in one canvas. Every cell is a drum of flaps: to show another letter it lets them fall
 * one after another, in the drum's order, until that letter is up. A frame redraws only the cells that are turning, and
 * nothing runs once the last flap has fallen.
 */

/** A letter, or one of the two printed flaps. `chip:<colour>` is a flap all in that colour. */
export type Glyph = string;
export const PLANE = "plane";
export const NEXT_DAY = "+1";

export type FlapCell = { x: number; y: number; row: number; col: number };

/** Sizes in cells: everything on the board scales with its width. */
export type FlapLayout = {
  cells: readonly FlapCell[];
  /** The board's width and height, in cell widths. */
  w: number;
  h: number;
  labels: readonly { x: number; text: string }[];
};

/** A cell's flaps, in cell widths: a little narrower than the cell, so neighbours do not touch. */
const FLAP = { w: 0.9, h: 1.46 } as const;

const DRUM = [" ", PLANE, NEXT_DAY, ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:"];
/** How many flaps fall at most before the right one: enough to be seen turning, too few to wait for. */
const TURNS = { least: 5, most: 11 } as const;
/** Milliseconds: one flap's fall, and how much later each row and each column starts. */
const FALL = 50;
const BY_ROW = 60;
const BY_COL = 9;

const INK = "#f4f0e6";
const WELL = "#0b0c0d";

function setFont(g: CanvasRenderingContext2D, weight: number, px: number, family: string, stretch: CanvasFontStretch) {
  g.font = `${weight} ${px}px ${family}`;
  if ("fontStretch" in g) g.fontStretch = stretch;
}

type Turning = { cell: number; start: number; fall: number; way: readonly number[] };

/** Repeatable small differences: the same board turns the same way each time. */
function hash(n: number) {
  const x = Math.sin(n * 91.7 + 17.3) * 24634.6345;
  return x - Math.floor(x);
}

function paintPlane(g: CanvasRenderingContext2D, w: number, h: number) {
  const s = w * 0.36;
  g.save();
  g.translate(w / 2, h / 2);
  g.scale(s, s);
  g.beginPath();
  // Seen from above, flying to the right.
  g.moveTo(1.12, 0);
  g.quadraticCurveTo(1.02, -0.17, 0.66, -0.17);
  g.lineTo(0.3, -0.17);
  g.lineTo(-0.28, -1.06);
  g.lineTo(-0.56, -1.06);
  g.lineTo(-0.24, -0.17);
  g.lineTo(-0.68, -0.15);
  g.lineTo(-0.94, -0.5);
  g.lineTo(-1.14, -0.5);
  g.lineTo(-0.98, 0);
  g.lineTo(-1.14, 0.5);
  g.lineTo(-0.94, 0.5);
  g.lineTo(-0.68, 0.15);
  g.lineTo(-0.24, 0.17);
  g.lineTo(-0.56, 1.06);
  g.lineTo(-0.28, 1.06);
  g.lineTo(0.3, 0.17);
  g.lineTo(0.66, 0.17);
  g.quadraticCurveTo(1.02, 0.17, 1.12, 0);
  g.closePath();
  g.fill();
  g.restore();
}

/** All flaps side by side, each a whole cell: the flap's two halves with the letter across them. */
function paintAtlas(fonts: DeskFonts, glyphs: readonly Glyph[], w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w * glyphs.length;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) return c;
  const half = h / 2;
  const r = Math.max(1, w * 0.09);
  const top = g.createLinearGradient(0, 0, 0, half);
  top.addColorStop(0, "#34363a");
  top.addColorStop(1, "#26282b");
  const low = g.createLinearGradient(0, half, 0, h);
  low.addColorStop(0, "#212326");
  low.addColorStop(1, "#2b2d31");
  const size = h * 0.78;
  glyphs.forEach((glyph, i) => {
    g.save();
    g.translate(i * w, 0);
    g.beginPath();
    g.roundRect(0, 0, w, h, r);
    g.clip();
    const chip = glyph.startsWith("chip:") ? glyph.slice(5) : null;
    g.fillStyle = chip ?? top;
    g.fillRect(0, 0, w, half);
    g.fillStyle = chip ?? low;
    g.fillRect(0, half, w, half);
    if (chip) {
      g.fillStyle = "rgba(0, 0, 0, 0.1)";
      g.fillRect(0, half, w, half);
    }
    g.fillStyle = INK;
    if (glyph === PLANE) paintPlane(g, w, h);
    else if (!chip && glyph !== " ") {
      const small = glyph.length > 1;
      setFont(g, 700, small ? size * 0.62 : size, fonts.display, "condensed");
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      const wide = g.measureText(glyph).width;
      const fit = Math.min(1, (w * 0.86) / wide);
      g.translate(w / 2, half + (small ? size * 0.62 : size) * 0.355);
      g.scale(fit, 1);
      g.fillText(glyph, 0, 0);
      g.scale(1 / fit, 1);
      g.translate(-w / 2, -(half + (small ? size * 0.62 : size) * 0.355));
    }
    // The gap between the halves, its lit lower lip, and the pins the flaps turn on.
    const line = Math.max(1, Math.round(h * 0.028));
    g.fillStyle = "rgba(255, 255, 255, 0.09)";
    g.fillRect(0, half + line / 2, w, Math.max(1, line * 0.6));
    g.fillStyle = WELL;
    g.fillRect(0, Math.round(half - line / 2), w, line);
    const pin = Math.max(1, Math.round(w * 0.07));
    g.fillRect(0, half - pin * 1.6, pin, pin * 3.2);
    g.fillRect(w - pin, half - pin * 1.6, pin, pin * 3.2);
    g.restore();
  });
  return c;
}

export function createFlapBoard(canvas: HTMLCanvasElement, fonts: DeskFonts, chips: readonly string[]) {
  const g = canvas.getContext("2d");
  const glyphs: readonly Glyph[] = [...DRUM, ...chips.map((c) => `chip:${c}`)];
  /** The two drums: the letters', and the colours', which starts blank too. */
  const letters = DRUM.map((_, i) => i);
  const colours = [0, ...chips.map((_, i) => DRUM.length + i)];
  const indexOf = new Map(glyphs.map((k, i) => [k, i]));
  let layout: FlapLayout | null = null;
  let atlas: HTMLCanvasElement | null = null;
  /** Device pixels: a cell, and its flaps. */
  let unit = 0;
  let fw = 0;
  let half = 0;
  let shown: number[] = [];
  let turning: Turning[] = [];
  let raf = 0;

  const at = (cell: number) => {
    const c = (layout as FlapLayout).cells[cell];
    return { x: Math.round(c.x * unit), y: Math.round(c.y * unit) };
  };

  function rest(cell: number) {
    if (!g || !atlas) return;
    const { x, y } = at(cell);
    g.drawImage(atlas, shown[cell] * fw, 0, fw, half * 2, x, y, fw, half * 2);
  }

  /** One flap of the cell on its way down: `p` from 0, upright, to 1, down. */
  function fall(cell: number, from: number, to: number, p: number) {
    if (!g || !atlas) return;
    const { x, y } = at(cell);
    // Behind it: the next letter's upper half, and this one's lower half still in place.
    g.drawImage(atlas, to * fw, 0, fw, half, x, y, fw, half);
    g.drawImage(atlas, from * fw, half, fw, half, x, y + half, fw, half);
    const turn = Math.cos(p * Math.PI);
    g.fillStyle = "#000";
    if (turn > 0) {
      const high = half * turn;
      g.drawImage(atlas, from * fw, 0, fw, half, x, y + half - high, fw, high);
      g.globalAlpha = 0.5 * p;
      g.fillRect(x, y + half - high, fw, high);
      g.globalAlpha = 0.45 * p;
      g.fillRect(x, y + half, fw, half);
    } else {
      const high = -half * turn;
      g.globalAlpha = 0.5 * (1 - p);
      g.fillRect(x, y + half, fw, half);
      g.globalAlpha = 1;
      g.drawImage(atlas, to * fw, half, fw, half, x, y + half, fw, high);
      g.globalAlpha = 0.6 * (1 - p);
      g.fillRect(x, y + half, fw, high);
    }
    g.globalAlpha = 1;
  }

  function frame(now: number) {
    raf = 0;
    turning = turning.filter((t) => {
      const on = now - t.start;
      if (on < 0) return true;
      const step = Math.floor(on / t.fall);
      if (step >= t.way.length - 1) {
        shown[t.cell] = t.way[t.way.length - 1];
        rest(t.cell);
        return false;
      }
      // It falls: slowly over the top, then fast.
      const p = (on / t.fall - step) ** 1.5;
      shown[t.cell] = t.way[step];
      fall(t.cell, t.way[step], t.way[step + 1], p);
      return true;
    });
    if (turning.length) raf = requestAnimationFrame(frame);
  }

  /** The flaps between two letters, in the drum's order, no more than a few of them. */
  function wayTo(from: number, to: number, seed: number): number[] {
    const drum = from >= DRUM.length || to >= DRUM.length ? colours : letters;
    const a = Math.max(0, drum.indexOf(from));
    const b = Math.max(0, drum.indexOf(to));
    const between = (b - a + drum.length) % drum.length || drum.length;
    const n = Math.min(between, TURNS.least + Math.floor(seed * (TURNS.most - TURNS.least + 1)));
    const out = [from];
    for (let k = n - 1; k >= 0; k--) out.push(drum[(b - k + drum.length) % drum.length]);
    return out;
  }

  return {
    /** Lay the board out for a canvas of this many CSS pixels across. Everything on it is drawn at rest. */
    size(next: FlapLayout, cssW: number, dpr: number) {
      layout = next;
      unit = (cssW * dpr) / next.w;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(next.h * unit);
      fw = Math.max(2, Math.round(FLAP.w * unit));
      half = Math.max(2, Math.round((FLAP.h * unit) / 2));
      atlas = paintAtlas(fonts, glyphs, fw, half * 2);
      cancelAnimationFrame(raf);
      raf = 0;
      turning = [];
      shown = next.cells.map((_, i) => shown[i] ?? 0);
      if (!g) return;
      g.clearRect(0, 0, canvas.width, canvas.height);
      const edge = Math.max(1, Math.round(unit * 0.05));
      g.fillStyle = WELL;
      next.cells.forEach((_, i) => {
        const { x, y } = at(i);
        g.fillRect(x - edge, y - edge, fw + edge * 2, half * 2 + edge * 2);
      });
      g.fillStyle = "#b9b5aa";
      const px = Math.min(13 * dpr, unit * 0.62);
      setFont(g, 550, px, fonts.display, "normal");
      g.textAlign = "left";
      g.textBaseline = "alphabetic";
      for (const l of next.labels) g.fillText(l.text, Math.round(l.x * unit), Math.round(unit * 0.82));
    },
    /** Show these letters, one per cell: at once, or by letting the flaps fall to them. `all` turns every cell. */
    show(next: readonly Glyph[], how: "now" | "turn", all = false) {
      if (!layout) return;
      const now = performance.now();
      // What is still turning stops where it was going.
      for (const t of turning) shown[t.cell] = t.way[t.way.length - 1];
      turning = [];
      layout.cells.forEach((c, i) => {
        const to = indexOf.get(next[i] ?? " ") ?? 0;
        if (how === "now" || (to === shown[i] && !all)) {
          shown[i] = to;
          rest(i);
          return;
        }
        const seed = hash(i + 1);
        turning.push({ cell: i, start: now + c.row * BY_ROW + c.col * BY_COL + seed * 50, fall: FALL * (0.92 + hash(i + 301) * 0.2), way: wayTo(shown[i], to, hash(i + 77)) });
      });
      if (turning.length && !raf) raf = requestAnimationFrame(frame);
    },
    dispose() {
      cancelAnimationFrame(raf);
      turning = [];
    },
  };
}

export type FlapBoard = ReturnType<typeof createFlapBoard>;
