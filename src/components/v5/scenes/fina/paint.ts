import type { DeskFonts } from "@/components/v4/desk/paint";
import type { Display } from "./calculator";
import layout from "./calculator.json";

/*
 * The calculator's printing, painted at runtime: one canvas for everything printed on the face (keycaps and their
 * legends, the 2nd-function labels above the keys, the display surround and the plain model name), and one for the
 * LCD. Both are laid out in centimetres from calculator.json, the file the Blender script builds from.
 *
 * Print canvas: x across the body, y from the display end (top) down; the model's Print surfaces share a planar UV
 * that matches it. LCD canvas: the LCD window, top edge toward the display end.
 */

type Shape = { w: number; d: number; r: number; label: number };
type KeyDef = (typeof layout.keys)[number];

export const BODY = layout.body;
const W = layout.body.w;
const L = layout.body.l;
const SHAPES = layout.shapes as Record<string, Shape>;

/** Where a key sits on the face (cm; y toward the display end) and its footprint. */
export function keyBox(k: KeyDef) {
  const s = SHAPES[k.shape];
  return { x: layout.cols[k.col], y: k.y, w: s.w, d: s.d, r: s.r, label: s.label };
}

const CAP: Record<string, { fill: string; ink: string }> = {
  black: { fill: "#242426", ink: "#f2f2ef" },
  white: { fill: "#ecece9", ink: "#1b1b1c" },
  grey: { fill: "#9d9994", ink: "#ffffff" },
  cream: { fill: "#e6d6ac", ink: "#fffdf5" },
};
const FACE = "#1c1c1e";
const PANEL = "#9b9b98";
const SECOND = "#e6cf98";

function rrect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

/** Condensed bold text, centred on (x, y) (y is the middle of the capitals), at most maxW wide. */
function label(g: CanvasRenderingContext2D, fonts: DeskFonts, text: string, x: number, y: number, size: number, maxW: number, weight = 700, squeeze = 0.82) {
  g.font = `${weight} ${size}px ${fonts.display}`;
  const w = g.measureText(text).width * squeeze;
  const k = w > maxW ? maxW / w : 1;
  g.save();
  g.translate(x, y);
  g.scale(squeeze * k, 1);
  g.textAlign = "center";
  g.textBaseline = "middle";
  // Capitals sit a hair high with "middle"; nudge to their optical centre.
  g.fillText(text, 0, size * 0.04);
  g.restore();
}

/** A stroke icon in a box of size s centred on (x, y): arrows, the radical, a delta, operators, bars. */
function icon(g: CanvasRenderingContext2D, kind: string, x: number, y: number, s: number, color: string) {
  g.save();
  g.translate(x, y);
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = s * 0.13;
  g.lineCap = "butt";
  g.lineJoin = "miter";
  const line = (pts: number[][]) => {
    g.beginPath();
    pts.forEach(([px, py], i) => (i ? g.lineTo(px * s, py * s) : g.moveTo(px * s, py * s)));
    g.stroke();
  };
  const head = (pts: number[][]) => {
    g.beginPath();
    pts.forEach(([px, py], i) => (i ? g.lineTo(px * s, py * s) : g.moveTo(px * s, py * s)));
    g.closePath();
    g.fill();
  };
  switch (kind) {
    case "up":
      line([[0, 0.42], [0, -0.12]]);
      head([[0, -0.46], [-0.26, -0.1], [0.26, -0.1]]);
      break;
    case "down":
      line([[0, -0.42], [0, 0.12]]);
      head([[0, 0.46], [-0.26, 0.1], [0.26, 0.1]]);
      break;
    case "right":
      g.lineWidth = s * 0.11;
      line([[-0.62, 0], [0.3, 0]]);
      head([[0.66, 0], [0.26, -0.24], [0.26, 0.24]]);
      break;
    case "div":
      g.lineWidth = s * 0.12;
      line([[-0.38, 0], [0.38, 0]]);
      g.beginPath();
      g.arc(0, -0.26 * s, s * 0.085, 0, Math.PI * 2);
      g.arc(0, 0.26 * s, s * 0.085, 0, Math.PI * 2);
      g.fill();
      break;
    case "mul":
      g.lineWidth = s * 0.12;
      line([[-0.27, -0.27], [0.27, 0.27]]);
      line([[0.27, -0.27], [-0.27, 0.27]]);
      break;
    case "sub":
      g.lineWidth = s * 0.12;
      line([[-0.36, 0], [0.36, 0]]);
      break;
    case "add":
      g.lineWidth = s * 0.12;
      line([[-0.36, 0], [0.36, 0]]);
      line([[0, -0.36], [0, 0.36]]);
      break;
    case "eq":
      g.lineWidth = s * 0.11;
      line([[-0.36, -0.15], [0.36, -0.15]]);
      line([[-0.36, 0.15], [0.36, 0.15]]);
      break;
    case "delta":
      g.lineWidth = s * 0.1;
      g.beginPath();
      g.moveTo(0, -0.42 * s);
      g.lineTo(0.36 * s, 0.38 * s);
      g.lineTo(-0.36 * s, 0.38 * s);
      g.closePath();
      g.stroke();
      break;
  }
  g.restore();
}

/** Text with a superscript (x², yˣ, eˣ) or a radical (√x), centred. */
function math(g: CanvasRenderingContext2D, fonts: DeskFonts, legend: string, x: number, y: number, size: number, color: string) {
  g.fillStyle = color;
  const italic = (t: string, px: number, cx: number, cy: number) => {
    g.save();
    g.font = `600 ${px}px ${fonts.display}`;
    g.translate(cx, cy);
    g.transform(1, 0, -0.2, 1, 0, 0);
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText(t, 0, 0);
    g.restore();
    g.font = `600 ${px}px ${fonts.display}`;
    return g.measureText(t).width;
  };
  g.font = `600 ${size}px ${fonts.display}`;
  if (legend === "√x") {
    const w = g.measureText("x").width;
    const left = x - (size * 0.55 + w) / 2;
    g.save();
    g.strokeStyle = color;
    g.lineWidth = size * 0.09;
    g.lineJoin = "miter";
    g.beginPath();
    g.moveTo(left, y + size * 0.02);
    g.lineTo(left + size * 0.12, y - size * 0.06);
    g.lineTo(left + size * 0.26, y + size * 0.36);
    g.lineTo(left + size * 0.46, y - size * 0.44);
    g.lineTo(left + size * 0.55 + w + size * 0.08, y - size * 0.44);
    g.stroke();
    g.restore();
    italic("x", size, left + size * 0.55, y + size * 0.04);
    return;
  }
  if (legend === "1/x") {
    g.font = `700 ${size}px ${fonts.display}`;
    const a = g.measureText("1/").width * 0.85;
    const w = a + g.measureText("x").width;
    g.save();
    g.translate(x - w / 2, y + size * 0.04);
    g.scale(0.85, 1);
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText("1/", 0, 0);
    g.restore();
    italic("x", size, x - w / 2 + a, y + size * 0.04);
    return;
  }
  // Base and superscript: x², yˣ, eˣ.
  const base = legend[0];
  const sup = legend.slice(1) === "²" ? "2" : "x";
  const bw = g.measureText(base).width;
  g.font = `600 ${size * 0.62}px ${fonts.display}`;
  const sw = g.measureText(sup).width;
  const left = x - (bw + sw) / 2;
  italic(base, size, left, y + size * 0.06);
  if (sup === "2") {
    g.font = `700 ${size * 0.6}px ${fonts.display}`;
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText(sup, left + bw + size * 0.02, y - size * 0.3);
  } else italic(sup, size * 0.62, left + bw + size * 0.02, y - size * 0.3);
}

/** A primary legend on a keycap. */
function legendOn(g: CanvasRenderingContext2D, fonts: DeskFonts, k: KeyDef, cx: number, cy: number, kw: number, kd: number, ink: string, px: number) {
  g.fillStyle = ink;
  const icons: Record<string, string> = { "↑": "up", "↓": "down", "→": "right", "÷": "div", "×": "mul", "−": "sub", "+": "add", "=": "eq" };
  const kind = icons[k.legend];
  if (kind) {
    const big = k.shape === "op";
    icon(g, kind, cx, cy, (big ? 0.52 : 0.36) * px, ink);
    return;
  }
  if (k.legend === "√x" || k.legend === "x²" || k.legend === "yˣ" || k.legend === "1/x") {
    math(g, fonts, k.legend, cx, cy, 0.27 * px, ink);
    return;
  }
  if (k.shape === "num") {
    // Digits large and upright; the point is a dot.
    if (k.legend === ".") {
      g.beginPath();
      g.arc(cx, cy + 0.05 * px, 0.06 * px, 0, Math.PI * 2);
      g.fill();
      return;
    }
    if (k.legend === "+|−") {
      label(g, fonts, "+|−", cx, cy, 0.34 * px, kw * 0.78, 600, 0.9);
      return;
    }
    label(g, fonts, k.legend, cx, cy, 0.46 * px, kw * 0.7, 600, 0.92);
    return;
  }
  const size = k.legend.length > 4 ? 0.22 : k.legend.length > 3 ? 0.25 : 0.27;
  label(g, fonts, k.legend, cx, cy, size * px, kw * 0.84, 700, 0.8);
  void kd;
}

/** A 2nd-function label above a key. */
function secondLabel(g: CanvasRenderingContext2D, fonts: DeskFonts, text: string, cx: number, cy: number, px: number) {
  g.fillStyle = SECOND;
  if (text === "Δ%") {
    const s = 0.17 * px;
    icon(g, "delta", cx - s * 0.45, cy, s, SECOND);
    label(g, fonts, "%", cx + s * 0.42, cy, s, s, 700, 0.85);
    return;
  }
  if (text === "eˣ") {
    math(g, fonts, "eˣ", cx, cy + 0.01 * px, 0.17 * px, SECOND);
    return;
  }
  if (text === "x!") {
    g.save();
    g.font = `700 ${0.17 * px}px ${fonts.display}`;
    g.translate(cx, cy + 0.006 * px);
    g.transform(1, 0, -0.2, 1, 0, 0);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("x!", 0, 0);
    g.restore();
    return;
  }
  label(g, fonts, text, cx, cy, 0.165 * px, 1.25 * px, 700, 0.84);
}

/** The bars in ON|OFF, CE|C and +|− are drawn by the font; this paints everything else printed on the face. */
export function paintPrint(g: CanvasRenderingContext2D, fonts: DeskFonts) {
  const cw = g.canvas.width;
  const ch = g.canvas.height;
  const px = cw / W;
  const X = (x: number) => (x + W / 2) * px;
  const Y = (y: number) => (L / 2 - y) * px;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = FACE;
  g.fillRect(0, 0, cw, ch);

  // The display surround, and the model name on it.
  const p = layout.panel;
  g.fillStyle = PANEL;
  rrect(g, X(-p.x) - 2, Y(p.top) - 2, (2 * p.x) * px + 4, (p.top - p.bottom) * px + 4, p.r * px);
  g.fill();
  const nm = layout.name;
  g.fillStyle = "#1e1e1f";
  const size = nm.h * px;
  g.font = `800 ${size}px ${fonts.display}`;
  const a = "BA II";
  g.save();
  g.font = `800 ${size}px ${fonts.display}`;
  const aw = g.measureText(a).width * 0.9;
  g.font = `500 ${size}px ${fonts.display}`;
  const bw = g.measureText(" Plus").width * 0.92;
  const left = X(0) - (aw + bw) / 2;
  g.translate(left, Y(nm.y));
  g.textBaseline = "middle";
  g.textAlign = "left";
  g.save();
  g.scale(0.9, 1);
  g.font = `800 ${size}px ${fonts.display}`;
  g.fillText(a, 0, size * 0.04);
  g.restore();
  g.translate(aw, 0);
  g.transform(0.92, 0, -0.2 * 0.92, 1, 0, 0);
  g.font = `500 ${size}px ${fonts.display}`;
  g.fillText(" Plus", 0, size * 0.04);
  g.restore();

  // The LCD frame's light rim shows on the panel's inner edge (the model has the rim as its own part).

  // Keycaps and legends.
  for (const k of layout.keys) {
    const b = keyBox(k);
    const cap = CAP[k.color];
    const cx = X(b.x);
    const cy = Y(b.y);
    const kw = b.w * px;
    const kd = b.d * px;
    g.fillStyle = cap.fill;
    // A little past the outline, so the rounded top edge takes the cap's colour.
    rrect(g, cx - kw / 2 - 2, cy - kd / 2 - 2, kw + 4, kd + 4, b.r * px + 2);
    g.fill();
    legendOn(g, fonts, k, cx, cy, kw, kd, cap.ink, px);
    if (k.second) secondLabel(g, fonts, k.second, cx, Y(b.y + b.label), px);
  }
}

/* ---------------------------------------------------------------- the LCD */

const LCD = layout.lcd;
export const LCD_W_CM = 2 * LCD.x;
export const LCD_H_CM = LCD.top - LCD.bottom;

const SEG7: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abged",
  "3": "abgcd",
  "4": "fgbc",
  "5": "afgcd",
  "6": "afgedc",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
  "-": "g",
  " ": "",
};

/** Letters for labels and words, as strokes in a unit box (x right, y down; 0.5 is the middle). */
const STROKES: Record<string, number[][][]> = {
  A: [[[0, 1], [0, 0], [1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]],
  B: [[[0, 0], [0, 1], [0.82, 1], [1, 0.84], [1, 0.62], [0.84, 0.5], [0, 0.5]], [[0, 0], [0.78, 0], [0.94, 0.14], [0.94, 0.36], [0.8, 0.5]]],
  C: [[[1, 0], [0, 0], [0, 1], [1, 1]]],
  D: [[[0, 0], [0, 1], [0.66, 1], [1, 0.7], [1, 0.3], [0.66, 0], [0, 0]]],
  E: [[[1, 0], [0, 0], [0, 1], [1, 1]], [[0, 0.5], [0.78, 0.5]]],
  F: [[[1, 0], [0, 0], [0, 1]], [[0, 0.5], [0.78, 0.5]]],
  G: [[[1, 0], [0, 0], [0, 1], [1, 1], [1, 0.52], [0.5, 0.52]]],
  H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]],
  I: [[[0.5, 0], [0.5, 1]], [[0.12, 0], [0.88, 0]], [[0.12, 1], [0.88, 1]]],
  K: [[[0, 0], [0, 1]], [[1, 0], [0.06, 0.5], [1, 1]]],
  L: [[[0, 0], [0, 1], [1, 1]]],
  M: [[[0, 1], [0, 0], [0.5, 0.52], [1, 0], [1, 1]]],
  N: [[[0, 1], [0, 0], [1, 1], [1, 0]]],
  O: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]],
  P: [[[0, 1], [0, 0], [1, 0], [1, 0.52], [0, 0.52]]],
  R: [[[0, 1], [0, 0], [1, 0], [1, 0.5], [0, 0.5]], [[0.42, 0.5], [1, 1]]],
  S: [[[1, 0], [0, 0], [0, 0.5], [1, 0.5], [1, 1], [0, 1]]],
  T: [[[0, 0], [1, 0]], [[0.5, 0], [0.5, 1]]],
  U: [[[0, 0], [0, 1], [1, 1], [1, 0]]],
  V: [[[0, 0], [0.5, 1], [1, 0]]],
  W: [[[0, 0], [0, 1], [0.5, 0.48], [1, 1], [1, 0]]],
  X: [[[0, 0], [1, 1]], [[1, 0], [0, 1]]],
  Y: [[[0, 0], [0.5, 0.5], [1, 0]], [[0.5, 0.5], [0.5, 1]]],
  "/": [[[0.1, 1], [0.9, 0]]],
  "?": [[[0, 0.12], [0, 0], [1, 0], [1, 0.48], [0.5, 0.48], [0.5, 0.74]], [[0.5, 0.88], [0.5, 1]]],
  o: [[[0, 0.48], [1, 0.48], [1, 1], [0, 1], [0, 0.48]]],
  r: [[[0, 1], [0, 0.48], [1, 0.48]]],
};

export type LcdTheme = { bg0: string; bg1: string; ink: string; ghost: string; shadow: string };
export const LCD_LIGHT: LcdTheme = { bg0: "#ccd2c2", bg1: "#bec5b3", ink: "#1d241e", ghost: "rgba(29,36,30,0.018)", shadow: "rgba(38,50,38,0.16)" };

const SLANT = Math.tan((6.5 * Math.PI) / 180);

/** Paint the LCD for a display state. */
export function paintLcd(g: CanvasRenderingContext2D, fonts: DeskFonts, d: Display, theme: LcdTheme = LCD_LIGHT) {
  const cw = g.canvas.width;
  const ch = g.canvas.height;
  const k = cw / LCD_W_CM; // px per cm
  g.setTransform(1, 0, 0, 1, 0, 0);
  const grad = g.createLinearGradient(0, 0, 0, ch);
  grad.addColorStop(0, theme.bg0);
  grad.addColorStop(1, theme.bg1);
  g.fillStyle = grad;
  g.fillRect(0, 0, cw, ch);
  // The reflector darkens a little toward the window's edges.
  const v = g.createRadialGradient(cw / 2, ch / 2, ch * 0.4, cw / 2, ch / 2, cw * 0.62);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(30,40,30,0.14)");
  g.fillStyle = v;
  g.fillRect(0, 0, cw, ch);

  // Main row (measured from the current case's LCD): three label cells and their = on the left third, then ten
  // digit cells right-aligned in the rest.
  const h = 0.9 * k; // digit height
  const top = 0.62 * k;
  const dw = 0.33 * k; // digit width
  const pitch = 0.42 * k;
  const right = LCD_W_CM * k - 0.24 * k;
  const t = 0.12 * h;

  /** Draw a set of polygons (in a box at x0, y0 of height h) as lit segments, with their faint shadow. */
  const draw = (polys: number[][][], lit: boolean) => {
    const pass = (dx: number, dy: number, color: string) => {
      g.fillStyle = color;
      for (const poly of polys) {
        g.beginPath();
        poly.forEach(([px, py], i) => (i ? g.lineTo(px + dx, py + dy) : g.moveTo(px + dx, py + dy)));
        g.closePath();
        g.fill();
      }
    };
    if (lit) {
      pass(0.03 * k, 0.045 * k, theme.shadow);
      pass(0, 0, theme.ink);
    } else pass(0, 0, theme.ghost);
  };

  const skew = (x0: number, y0: number, hh: number) => (px: number, py: number) => [x0 + px + (hh - py) * SLANT, y0 + py];

  /** One seven-segment digit at x0 (left of its box), its segments by letter. */
  const digit7 = (x0: number, lit: string, ghost = true) => {
    const w = dw;
    const g2 = 0.018 * h;
    const P = skew(x0, top, h);
    const H = (xa: number, xb: number, y: number) => [
      P(xa + g2, y), P(xa + g2 + t / 2, y - t / 2), P(xb - g2 - t / 2, y - t / 2), P(xb - g2, y), P(xb - g2 - t / 2, y + t / 2), P(xa + g2 + t / 2, y + t / 2),
    ];
    const V = (x: number, ya: number, yb: number) => [
      P(x, ya + g2), P(x + t / 2, ya + g2 + t / 2), P(x + t / 2, yb - g2 - t / 2), P(x, yb - g2), P(x - t / 2, yb - g2 - t / 2), P(x - t / 2, ya + g2 + t / 2),
    ];
    const segs: Record<string, number[][]> = {
      a: H(t / 2, w - t / 2, t / 2),
      g: H(t / 2, w - t / 2, h / 2),
      d: H(t / 2, w - t / 2, h - t / 2),
      f: V(t / 2, t / 2, h / 2),
      b: V(w - t / 2, t / 2, h / 2),
      e: V(t / 2, h / 2, h - t / 2),
      c: V(w - t / 2, h / 2, h - t / 2),
    };
    if (ghost) draw(Object.values(segs), false);
    draw([...lit].map((s) => segs[s]), true);
  };

  /** One letter from the stroke font, in a cell at x0 of width cwid and height hh (top-aligned with the digits). */
  const letter = (x0: number, c: string, cwid: number, hh: number) => {
    if (SEG7[c] !== undefined) {
      digit7(x0, SEG7[c], false);
      return;
    }
    const strokes = STROKES[c] ?? STROKES[c.toUpperCase()];
    if (!strokes) return;
    const P = skew(x0, top + (h - hh), hh);
    const lw = t * 0.92;
    const inset = lw / 2;
    const polys: number[][][] = [];
    for (const s of strokes) {
      // Each stroke as quads (butt ends, square joins), so it shades like the segments.
      for (let i = 0; i + 1 < s.length; i++) {
        const [ax, ay] = [inset + s[i][0] * (cwid - 2 * inset), inset + s[i][1] * (hh - 2 * inset)];
        const [bx, by] = [inset + s[i + 1][0] * (cwid - 2 * inset), inset + s[i + 1][1] * (hh - 2 * inset)];
        const len = Math.hypot(bx - ax, by - ay) || 1;
        const nx = (-(by - ay) / len) * (lw / 2);
        const ny = ((bx - ax) / len) * (lw / 2);
        const ex = ((bx - ax) / len) * (lw / 2);
        const ey = ((by - ay) / len) * (lw / 2);
        polys.push([P(ax - ex + nx, ay - ey + ny), P(bx + ex + nx, by + ey + ny), P(bx + ex - nx, by + ey - ny), P(ax - ex - nx, ay - ey - ny)]);
      }
    }
    draw(polys, true);
  };

  const dot = (x: number, comma: boolean) => {
    const P = skew(x, top, h);
    const r = t * 0.62;
    const polys = [[P(-r, h - 2 * r), P(r, h - 2 * r), P(r, h), P(-r, h)]];
    if (comma) polys.push([P(r * 0.2, h + 0.1 * r), P(r, h + 0.1 * r), P(-r * 0.4, h + 1.9 * r), P(-r * 1.1, h + 1.9 * r)]);
    draw(polys, true);
  };

  if (!d.on) return;

  // Indicators along the top.
  const ind = d.ind;
  const iy = 0.2 * k;
  const isz = 0.17 * k;
  g.fillStyle = theme.ink;
  const word = (text: string, x: number, on: boolean) => {
    if (!on) return;
    g.save();
    g.font = `700 ${isz}px ${fonts.display}`;
    g.translate(x * k, iy);
    g.transform(0.86, 0, -0.1, 1, 0, 0);
    g.textBaseline = "middle";
    g.textAlign = "left";
    g.fillText(text, 0, 0);
    g.restore();
  };
  word("2nd", 0.22, ind.second);
  word("INV", 0.64, ind.inv);
  word("HYP", 1.06, ind.hyp);
  word("COMPUTE", 1.86, ind.compute);
  word("ENTER", 2.86, ind.enter);
  word("SET", 3.56, ind.set);
  if (ind.updown) {
    g.save();
    g.translate(4.1 * k, iy);
    const s = isz;
    g.beginPath();
    g.moveTo(-0.05 * s, -0.45 * s);
    g.lineTo(0.3 * s, 0.32 * s);
    g.lineTo(-0.4 * s, 0.32 * s);
    g.closePath();
    g.moveTo(0.55 * s, 0.45 * s);
    g.lineTo(0.2 * s, -0.32 * s);
    g.lineTo(0.9 * s, -0.32 * s);
    g.closePath();
    g.fill();
    g.restore();
  }
  word("DEL", 4.46, ind.del);
  word("INS", 4.92, ind.ins);
  word("BGN", 5.38, ind.bgn);

  // A word in place of the number (END, BGN, RST ?, Error 5): left, in the stroke font.
  const lw = 0.38 * k;
  const lpitch = 0.46 * k;
  if (d.word) {
    [...d.word].forEach((c, i) => letter(0.22 * k + i * lpitch, c, lw, h));
    return;
  }

  // The label (up to three cells) and its =.
  const lx = 0.2 * k;
  [...d.label].forEach((c, i) => {
    const small = c === "o";
    letter(lx + i * lpitch, c, small ? lw * 0.8 : lw, h);
  });
  if (d.eq) {
    const P = skew(lx + 3 * lpitch - 0.02 * k, top, h);
    const bw = 0.24 * k;
    const bh = t * 0.8;
    draw(
      [
        [P(0, h * 0.36), P(bw, h * 0.36), P(bw, h * 0.36 + bh), P(0, h * 0.36 + bh)],
        [P(0, h * 0.62), P(bw, h * 0.62), P(bw, h * 0.62 + bh), P(0, h * 0.62 + bh)],
      ],
      true,
    );
  }

  // The number: digits into cells from the right, each point or separator after its digit.
  const cells: { ch: string; mark: "" | "." | "," }[] = [];
  for (const c of d.value) {
    if (c === "." || c === ",") {
      if (cells.length) cells[cells.length - 1].mark = c;
      else cells.push({ ch: "0", mark: c });
    } else if (c === " ") cells.push({ ch: " ", mark: "" });
    else cells.push({ ch: c, mark: "" });
  }
  const n = cells.length;
  for (let i = 0; i < 10; i++) {
    // Cell i counts from the right (0 = last digit).
    const x0 = right - dw - i * pitch;
    const cell = cells[n - 1 - i];
    if (!cell) {
      // Unlit cells still show faintly, as on a real LCD at an angle.
      digit7(x0, "", true);
      continue;
    }
    digit7(x0, SEG7[cell.ch] ?? "", true);
    if (cell.mark) dot(x0 + dw + (pitch - dw) / 2, cell.mark === ",");
  }
  if (d.neg) {
    const x0 = right - dw - Math.min(n, 10) * pitch;
    const P = skew(x0 + dw * 0.18, top, h);
    draw([[P(0, h / 2 - t / 2), P(dw * 0.74, h / 2 - t / 2), P(dw * 0.74, h / 2 + t / 2), P(0, h / 2 + t / 2)]], true);
  }
  if (d.star) {
    // The computed mark, top right.
    g.save();
    g.translate(right + 0.02 * k, top - 0.08 * k);
    g.fillStyle = theme.ink;
    const r = 0.075 * k;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      g.moveTo(0, 0);
      g.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
    }
    g.strokeStyle = theme.ink;
    g.lineWidth = 0.022 * k;
    g.stroke();
    g.restore();
  }
}
