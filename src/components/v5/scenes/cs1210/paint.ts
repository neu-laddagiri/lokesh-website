import { CS1210, OFFER, SEARCH } from "@/lib/v5/cs1210";
import { CARD, HOLDER, SHEET, TAB } from "./layout";

export type Fonts = { display: string; mono: string };

const INK = "#1f1d1a";
const INK_SOFT = "rgba(31, 29, 26, 0.62)";
const RULE_RED = "rgba(196, 58, 46, 0.78)";

export function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(8, Math.round(w));
  c.height = Math.max(8, Math.round(h));
  return c;
}

/** A seeded random stream, so every print comes out the same. */
function rand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ---------------------------------------------------------------- typed cards */

/**
 * A line typed on a card: where it sits on the face (cm from the card's top-left corner: its left edge, the top and
 * bottom of its band) and how wide it runs, so the typing reaches its end on time. The width starts as an estimate and
 * is measured when the line is painted in its font. `draw` paints it and says where its ink ends (cm).
 */
export type Line = { x: number; top: number; bottom: number; w: number };
type Typed = Line & { draw: (g: CanvasRenderingContext2D, f: Fonts) => number };

/** About how wide a run of text is (cm), from its length: the typing's pace, not the print. */
const runW = (text: string, size: number, mono: boolean) => text.length * size * (mono ? 0.6 : 0.52) + 0.1;

function line(x: number, base: number, size: number, text: string, font: (f: Fonts) => string, mono: boolean, color = INK): Typed {
  return {
    x,
    top: base - size * 1.05,
    bottom: base + size * 0.32,
    w: Math.min(CARD.w - x - 0.3, runW(text, size, mono)),
    draw: (g, f) => {
      g.fillStyle = color;
      g.font = font(f);
      g.fillText(text, x, base);
      return x + g.measureText(text).width;
    },
  };
}

/** The red rule under a card's heading, as an index card has it: typed like a line, quickly, across the card. */
function rule(y: number): Typed {
  return {
    x: 0.35,
    top: y - 0.05,
    bottom: y + 0.05,
    w: CARD.w - 0.7,
    draw: (g) => {
      g.strokeStyle = RULE_RED;
      g.lineWidth = 0.025;
      g.beginPath();
      g.moveTo(0.35, y);
      g.lineTo(CARD.w - 0.35, y);
      g.stroke();
      return CARD.w - 0.35;
    },
  };
}

/** The course's card: its title and term, a red rule, then the ten topics in two columns of five. */
const COURSE_TYPED: readonly Typed[] = (() => {
  const L = 0.55;
  const out: Typed[] = [
    line(L, 0.86, 0.34, CS1210.title, (f) => `700 0.34px ${f.display}`, false),
    line(L, 1.3, 0.21, `${CS1210.code} · ${CS1210.term} · one credit, weekly`, (f) => `500 0.21px ${f.mono}`, true, INK_SOFT),
    rule(1.52),
  ];
  CS1210.topics.forEach((topic, i) => {
    const col = i < 5 ? 0 : 1;
    const row = i % 5;
    const x = col ? 6.55 : L;
    const base = 2.06 + row * 0.5;
    const num = String(i + 1).padStart(2, "0");
    out.push({
      ...line(x, base, 0.23, `${num}  ${topic}`, () => "", true),
      draw: (g, f) => {
        g.font = `500 0.2px ${f.mono}`;
        g.fillStyle = INK_SOFT;
        g.fillText(num, x, base);
        g.font = `500 0.23px ${f.mono}`;
        g.fillStyle = INK;
        g.fillText(topic, x + 0.42, base);
        return x + 0.42 + g.measureText(topic).width;
      },
    });
  });
  return out;
})();

/** The Verisk card: the company in plain type and the role, a red rule, the five steps, and the co-op's dates. */
const VERISK_TYPED: readonly Typed[] = (() => {
  const L = 0.55;
  const out: Typed[] = [
    line(L, 1.06, 0.58, OFFER.company, (f) => `800 0.58px ${f.display}`, false),
    line(L, 1.54, 0.24, OFFER.title, (f) => `500 0.24px ${f.mono}`, true, INK_SOFT),
    rule(1.78),
  ];
  OFFER.timeline.forEach((step, i) => {
    const base = 2.46 + i * 0.7;
    out.push({
      ...line(L, base, 0.32, `${step.date}     ${step.label}`, () => "", false),
      draw: (g, f) => {
        g.font = `700 0.27px ${f.mono}`;
        g.fillStyle = INK;
        g.fillText(step.date, L, base);
        g.font = `500 0.32px ${f.display}`;
        g.fillText(step.label, L + 1.6, base);
        return L + 1.6 + g.measureText(step.label).width;
      },
    });
  });
  out.push(line(L, 6.98, 0.25, `${OFFER.city} · ${OFFER.dates}`, (f) => `500 0.25px ${f.mono}`, true, INK_SOFT));
  return out;
})();

export const COURSE_LINES: readonly Line[] = COURSE_TYPED;
export const VERISK_LINES: readonly Line[] = VERISK_TYPED;

/** A card's print: transparent but for the ink, `ppc` pixels a centimetre, the size of the card's face. */
export const cardCanvas = (ppc: number) => canvas(CARD.w * ppc, CARD.h * ppc);

function paintTyped(c: HTMLCanvasElement, lines: readonly Typed[], f: Fonts) {
  const g = c.getContext("2d")!;
  const k = c.width / CARD.w;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  g.scale(k, k);
  g.textBaseline = "alphabetic";
  g.textAlign = "left";
  // Each line's typing runs to where its ink ends, measured in the real font.
  for (const l of lines) l.w = Math.min(CARD.w - l.x - 0.05, Math.max(0.2, l.draw(g, f) - l.x + 0.06));
}

export const paintCourseCard = (c: HTMLCanvasElement, f: Fonts) => paintTyped(c, COURSE_TYPED, f);
export const paintVeriskCard = (c: HTMLCanvasElement, f: Fonts) => paintTyped(c, VERISK_TYPED, f);

/** Which typed lines are the course's topics (the count on the model reads these). */
export const TOPIC_LINES = { from: 3, count: CS1210.topics.length } as const;

/* ---------------------------------------------------------------- tabs, the label */

/** Each guide card's tab: the course, then a month and its count of applications. */
export const TAB_TEXT: readonly string[] = [CS1210.code, ...SEARCH.months.map((m) => `${m.short} · ${m.n}`)];

const TAB_PPC = 120;
export const tabCanvas = () => canvas(TAB.w0 * TAB_PPC, TAB.h * TAB_PPC);

/** A tab's print on pressboard: the text set in the middle of the tab's upper part. */
export function paintTab(c: HTMLCanvasElement, text: string, f: Fonts | null, board: string) {
  const g = c.getContext("2d")!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = board;
  g.fillRect(0, 0, c.width, c.height);
  if (!f) return;
  g.scale(TAB_PPC, TAB_PPC);
  g.fillStyle = INK;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.font = `750 0.44px ${f.display}`;
  g.fillText(text, TAB.w0 / 2, 0.78);
}

const LABEL_PPC = 110;
const LW = HOLDER.w - HOLDER.border;
const LH = HOLDER.h - HOLDER.border;
export const labelCanvas = () => canvas(LW * LABEL_PPC, LH * LABEL_PPC);

/** The label in the tray's holder: what the file is and when. */
export function paintLabel(c: HTMLCanvasElement, f: Fonts | null) {
  const g = c.getContext("2d")!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#f5f1e7";
  g.fillRect(0, 0, c.width, c.height);
  if (!f) return;
  g.scale(LABEL_PPC, LABEL_PPC);
  g.fillStyle = INK;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.font = `750 0.56px ${f.display}`;
  g.fillText("Co-op search", LW / 2, LH / 2 + 0.06);
  g.font = `500 0.26px ${f.mono}`;
  g.fillStyle = INK_SOFT;
  g.fillText(CS1210.term.toUpperCase(), LW / 2, LH / 2 + 0.52);
}

/* ---------------------------------------------------------------- the resume */

/**
 * The one-page resume, as its published layout runs: the name, a contact line, then Education, Skills, Experience and
 * Projects. Only the name and the section names are set in type; every other line is a plain bar (the resume names
 * other companies, and nothing on the model may). Rows are measured in centimetres down the page and spaced to fill it
 * exactly, margin to margin.
 */
type Row = { kind: "name" | "contact" | "heading" | "title" | "line" | "bullet"; text?: string };

const ROWS: readonly Row[] = (() => {
  const out: Row[] = [{ kind: "name", text: "Lokesh Addagiri" }, { kind: "contact" }];
  const section = (text: string, entries: readonly number[], plain = false) => {
    out.push({ kind: "heading", text });
    for (const n of entries) {
      if (!plain) out.push({ kind: "title" });
      for (let i = 0; i < n; i++) out.push({ kind: plain ? "line" : "bullet" });
    }
  };
  section("EDUCATION", [4, 1]);
  section("SKILLS", [4], true);
  section("EXPERIENCE", [3, 3, 3, 3, 2]);
  section("PROJECTS", [2, 2]);
  return out;
})();

const ROW_H: Record<Row["kind"], number> = { name: 1.0, contact: 0.62, heading: 0.78, title: 0.52, line: 0.44, bullet: 0.44 };
const TOP = 1.25;
const BOTTOM = 1.25;
const SIDE = 1.5;
const FILL = (SHEET.d - TOP - BOTTOM) / ROWS.reduce((s, r) => s + ROW_H[r.kind], 0);

/** Each row's top, down the page (cm), and the page's bands for printing: the heading block and each section. */
const LAID = (() => {
  let y = TOP;
  return ROWS.map((r) => {
    const top = y;
    y += ROW_H[r.kind] * FILL;
    return { ...r, top, h: ROW_H[r.kind] * FILL };
  });
})();

/** Where the print pauses: after the name and contact line, and after each section (cm down the page). */
export const RESUME_BANDS: readonly number[] = [
  0,
  ...LAID.filter((r, i) => r.kind === "heading" && i > 0).map((r) => r.top - 0.05),
  SHEET.d - BOTTOM + 0.2,
];

export const resumeCanvas = (ppc: number) => canvas(SHEET.w * ppc, SHEET.d * ppc);

export function paintResume(c: HTMLCanvasElement, f: Fonts) {
  const g = c.getContext("2d")!;
  const k = c.width / SHEET.w;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  g.scale(k, k);
  const r = rand(2026);
  const W = SHEET.w - 2 * SIDE;
  const bar = (x: number, y: number, w: number, h: number, a: number) => {
    g.fillStyle = `rgba(31, 29, 26, ${a})`;
    g.fillRect(x, y - h / 2, w, h);
  };
  for (const row of LAID) {
    const mid = row.top + row.h / 2;
    switch (row.kind) {
      case "name":
        g.fillStyle = INK;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.font = `800 0.62px ${f.display}`;
        g.fillText(row.text ?? "", SHEET.w / 2, mid);
        break;
      case "contact": {
        const parts = [2.3, 3.9, 3.3, 2.7];
        const total = parts.reduce((a, b) => a + b, 0) + 0.5 * (parts.length - 1);
        let x = (SHEET.w - total) / 2;
        for (const p of parts) {
          bar(x, mid, p, 0.11, 0.42);
          x += p + 0.5;
        }
        break;
      }
      case "heading":
        g.fillStyle = INK;
        g.textAlign = "left";
        g.textBaseline = "alphabetic";
        g.font = `700 0.3px ${f.display}`;
        g.fillText(row.text ?? "", SIDE, mid + 0.06);
        g.fillStyle = "rgba(31, 29, 26, 0.55)";
        g.fillRect(SIDE, mid + 0.17, W, 0.018);
        break;
      case "title":
        bar(SIDE, mid, 5.2 + r() * 4.2, 0.15, 0.82);
        {
          const w = 2.6 + r() * 1.2;
          bar(SIDE + W - w, mid, w, 0.12, 0.55);
        }
        break;
      case "line":
        bar(SIDE, mid, 2.0, 0.13, 0.78);
        bar(SIDE + 2.25, mid, 8 + r() * (W - 10.5), 0.11, 0.5);
        break;
      case "bullet":
        g.fillStyle = "rgba(31, 29, 26, 0.7)";
        g.beginPath();
        g.arc(SIDE + 0.32, mid, 0.06, 0, Math.PI * 2);
        g.fill();
        bar(SIDE + 0.6, mid, 11.5 + r() * (W - 12.4), 0.11, 0.5);
        break;
    }
  }
}

/* ---------------------------------------------------------------- birch */

/** A faint birch grain that repeats both ways: soft streaks along the canvas's width (u). */
export function paintGrain() {
  const W = 512;
  const H = 512;
  const c = canvas(W, H);
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, W, H);
  const r = rand(1210);
  for (let i = 0; i < 240; i++) {
    const y = r() * H;
    const a = 0.02 + r() * 0.05;
    const lw = 1 + r() * 5;
    const amp = 2 + r() * 6;
    const ph = r() * Math.PI * 2;
    g.strokeStyle = `rgba(150, 112, 60, ${a.toFixed(3)})`;
    g.lineWidth = lw;
    // Whole waves across the tile, and each streak drawn again a tile up and down, so the tile repeats without a join.
    for (const off of [-H, 0, H]) {
      g.beginPath();
      for (let x = -8; x <= W + 8; x += 16) {
        const yy = y + off + Math.sin((x / W) * Math.PI * 2 + ph) * amp;
        if (x === -8) g.moveTo(x, yy);
        else g.lineTo(x, yy);
      }
      g.stroke();
    }
  }
  return c;
}
