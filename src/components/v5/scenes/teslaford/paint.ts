import { TESLA_FORD as T } from "@/lib/v5/teslaford";
import { DIAL, FILING, PIVOT_Y, PRINT, SHEET, rowY, type StatementId } from "./layout";
import { pen } from "@/components/v4/desk/kit/pen";

export type Fonts = { display: string; mono: string };

const PAPER = "#f5f2ea";
const INK = "#18191c";
const GREY = "#5b5d62";
const RULE = "#2b2d31";
const HAIR = "rgba(40, 42, 46, 0.16)";
/** The site's yellow as a highlighter swipe: the linked figures. */
const MARK = "rgba(255, 210, 31, 0.55)";

function make(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  return [c, pen(c)];
}

/** A figure as the statements print it: thousands separated, a true minus. */
const fig = (v: number | null, digits = 0) =>
  v === null ? "" : (v < 0 ? "\u2212" : "") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/* ---------------------------------------------------------------- the three statements */

type Row = { label: string; values: readonly string[]; bold?: boolean; mark?: boolean; quiet?: boolean };

function statement(f: Fonts, px: number, title: string, sub: string, years: readonly string[], rights: readonly number[], rows: readonly (Row | "rule" | null)[], foot: string[]) {
  const W = SHEET.w * px;
  const H = SHEET.h * px;
  const [c, g] = make(W, H);
  const m = PRINT.margin * px;
  g.fillStyle = PAPER;
  g.fillRect(0, 0, W, H);
  g.textBaseline = "alphabetic";
  g.fillStyle = INK;
  g.font = `800 ${1.12 * px}px ${f.display}`;
  g.fillText(title, m, PRINT.titleY * px);
  g.fillStyle = GREY;
  g.font = `600 ${0.44 * px}px ${f.mono}`;
  g.fillText(sub, m, PRINT.subY * px);
  g.fillStyle = RULE;
  g.fillRect(m, PRINT.ruleY * px, W - 2 * m, 0.07 * px);
  // Column heads.
  g.textAlign = "right";
  g.font = `700 ${0.44 * px}px ${f.mono}`;
  g.fillStyle = INK;
  years.forEach((y, i) => g.fillText(y, rights[i] * px, PRINT.headY * px));
  g.fillStyle = HAIR;
  g.fillRect(m, (PRINT.headY + 0.42) * px, W - 2 * m, Math.max(1, 0.03 * px));
  let r = 0;
  for (const row of rows) {
    if (row === null) {
      r += 0.6;
      continue;
    }
    if (row === "rule") {
      g.fillStyle = RULE;
      g.fillRect(m, (rowY(r) - 0.95) * px, W - 2 * m, 0.04 * px);
      r += 0.35;
      continue;
    }
    const y = rowY(r) * px;
    if (row.mark) {
      g.fillStyle = MARK;
      g.fillRect(m - 0.25 * px, y - 0.58 * px, W - 2 * m + 0.5 * px, 0.82 * px);
    }
    g.textAlign = "left";
    g.fillStyle = row.quiet ? GREY : INK;
    g.font = `${row.bold ? 750 : 520} ${0.52 * px}px ${f.display}`;
    g.fillText(row.label, m, y);
    g.textAlign = "right";
    row.values.forEach((v, i) => {
      const quiet = /[a-z]/.test(v);
      g.fillStyle = quiet ? GREY : INK;
      g.font = quiet ? `italic 500 ${0.42 * px}px ${f.display}` : `${row.bold ? 700 : 560} ${0.5 * px}px ${f.mono}`;
      g.fillText(v, rights[i] * px, y);
    });
    g.fillStyle = HAIR;
    g.fillRect(m, y + 0.42 * px, W - 2 * m, Math.max(1, 0.02 * px));
    r += 1;
  }
  g.textAlign = "left";
  g.fillStyle = GREY;
  g.font = `500 ${0.38 * px}px ${f.mono}`;
  foot.forEach((line, i) => g.fillText(line, m, (SHEET.h - 1.5 - (foot.length - 1 - i) * 0.6) * px));
  return c;
}

/** Tesla's income statement, 2021 to 2024, with the two ratios of the workbook's Table A under it. */
function paintIncome(f: Fonts, px: number) {
  const I = T.income;
  const rows: (Row | "rule" | null)[] = I.lines.map((l) => ({
    label: l.label,
    values: l.values.map((v) => fig(v)),
    bold: "key" in l,
    mark: "key" in l && l.key === "netIncome",
  }));
  rows.push("rule");
  rows.push({ label: "Gross margin", values: I.grossMargin.map((v) => fig(v, 2)), quiet: true });
  rows.push({ label: "Net income growth", values: I.growth.map((v) => fig(v, 2)), quiet: true });
  return statement(f, px, "Income statement", "TESLA, INC.  ·  $ MILLIONS", I.years.map(String), [11.75, 14.5, 17.25, 20.0], rows, [
    "From the 10-K filings, as the report's exhibits give them.",
  ]);
}

/** Tesla's balance sheet lines, 2024 and 2023. */
function paintBalance(f: Fonts, px: number) {
  const B = T.balance;
  const totals = new Set(["Current assets", "Total assets", "Current liabilities", "Total liabilities", "Stockholders' equity"]);
  const rows = B.lines.map((l) => ({
    label: l.label,
    values: l.values.map((v) => fig(v)),
    bold: totals.has(l.label),
    mark: "key" in l && l.key === "equity",
  }));
  return statement(f, px, "Balance sheet", "TESLA, INC.  ·  $ MILLIONS", B.years.map(String), [15.2, 20.0], rows, [
    "Selected lines, from the 10-K filings.",
  ]);
}

/** The operating cash flow as the report builds it: from net income, with the total quoted from Macrotrends. */
function paintCash(f: Fonts, px: number) {
  const C = T.cash;
  const rows: (Row | "rule" | null)[] = [
    { label: "Net income", values: [fig(C.netIncome)], bold: true, mark: true },
    { label: "Non-cash expenses, such as depreciation", values: ["not provided"], quiet: true },
    { label: "Working capital changes", values: ["not provided"], quiet: true },
    "rule",
    { label: "Cash from operations", values: [`${fig(C.operating)}*`], bold: true },
  ];
  return statement(f, px, "Cash flow", "TESLA, INC.  ·  OPERATING  ·  $ MILLIONS", ["2024"], [20.0], rows, [
    "* As the report quotes it, from Macrotrends.",
  ]);
}

export function paintStatement(id: StatementId, f: Fonts, px: number) {
  if (id === "income") return paintIncome(f, px);
  if (id === "balance") return paintBalance(f, px);
  return paintCash(f, px);
}

/* ---------------------------------------------------------------- the index plate */

/** The arc behind the pointer: a degree a tick, Tesla's side on the left (the pointer leans to the heavier pan). */
export function paintDial(f: Fonts, px = 140) {
  const w = 2 * DIAL.x;
  const h = DIAL.y1 - DIAL.y0;
  const [c, g] = make(w * px, h * px);
  g.fillStyle = "#f2efe6";
  g.fillRect(0, 0, c.width, c.height);
  // Canvas point for a balance-frame point (x across, y up).
  const at = (x: number, y: number): [number, number] => [((x + DIAL.x) / w) * c.width, ((DIAL.y1 - y) / h) * c.height];
  const ray = (deg: number, r0: number, r1: number) => {
    const a = (deg * Math.PI) / 180;
    // A positive turn leans the pointer to the left.
    const [x0, y0] = at(-r0 * Math.sin(a), PIVOT_Y + r0 * Math.cos(a));
    const [x1, y1] = at(-r1 * Math.sin(a), PIVOT_Y + r1 * Math.cos(a));
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  };
  g.strokeStyle = INK;
  g.lineCap = "round";
  for (let d = -17; d <= 17; d++) {
    const major = d % 5 === 0;
    g.lineWidth = (major ? 0.05 : 0.026) * px;
    ray(d, major ? 6.35 : 6.7, 7.3);
  }
  // The level mark, in the accent.
  g.strokeStyle = "#e8b400";
  g.lineWidth = 0.09 * px;
  ray(0, 5.9, 7.35);
  g.fillStyle = INK;
  g.font = `700 ${0.36 * px}px ${f.display}`;
  g.textBaseline = "middle";
  g.textAlign = "center";
  const label = (text: string, deg: number) => {
    const a = (deg * Math.PI) / 180;
    const [x, y] = at(-5.45 * Math.sin(a), PIVOT_Y + 5.45 * Math.cos(a));
    g.save();
    g.translate(x, y);
    g.rotate(-a);
    g.fillText(text, 0, 0);
    g.restore();
  };
  label("Tesla", 12);
  label("Ford", -12);
  return c;
}

/* ---------------------------------------------------------------- the filings, the report, the paper's edge */

/** A 10-K's cover in plain type: the form, the company, the year. */
export function paintFiling(company: string, f: Fonts, px: number) {
  const W = FILING.w * px;
  const H = FILING.d * px;
  const [c, g] = make(W, H);
  g.fillStyle = "#f6f3ec";
  g.fillRect(0, 0, W, H);
  const m = 1.8 * px;
  g.fillStyle = INK;
  g.textBaseline = "alphabetic";
  g.font = `900 ${2.3 * px}px ${f.display}`;
  g.fillText("FORM 10-K", m, 5.0 * px);
  g.fillStyle = RULE;
  g.fillRect(m, 6.0 * px, W - 2 * m, 0.09 * px);
  g.fillStyle = INK;
  g.font = `800 ${1.45 * px}px ${f.display}`;
  g.fillText(company, m, 8.6 * px);
  g.fillStyle = GREY;
  g.font = `600 ${0.62 * px}px ${f.mono}`;
  g.fillText(`ANNUAL REPORT  ·  ${T.year}`, m, 10.0 * px);
  // The cover's boxes and small print, as grey rules.
  g.fillStyle = "rgba(40, 42, 46, 0.13)";
  for (let i = 0; i < 9; i++) g.fillRect(m, (12.4 + i * 0.95) * px, (W - 2 * m) * (i % 3 === 2 ? 0.62 : 1), 0.22 * px);
  g.strokeStyle = "rgba(40, 42, 46, 0.25)";
  g.lineWidth = 0.04 * px;
  g.strokeRect(m, 21.6 * px, W - 2 * m, 3.6 * px);
  return c;
}

/** The report's first page: the header lines, the title, the first heading, then its lines of text as grey rules. */
export function paintReport(f: Fonts, px: number) {
  const W = SHEET.w * px;
  const H = SHEET.h * px;
  const [c, g] = make(W, H);
  g.fillStyle = "#f7f5ee";
  g.fillRect(0, 0, W, H);
  const m = 2.5 * px;
  g.fillStyle = INK;
  g.textBaseline = "alphabetic";
  g.font = `500 ${0.48 * px}px ${f.display}`;
  ["Jake, Yulenny, Henry, Lokesh", T.code.replace(" ", ""), T.report.date].forEach((line, i) => g.fillText(line, m, (2.8 + i * 0.75) * px));
  g.textAlign = "center";
  g.font = `750 ${0.86 * px}px ${f.display}`;
  g.fillText("Financial Reporting Analysis:", W / 2, 6.9 * px);
  g.fillText("Tesla vs Ford", W / 2, 8.0 * px);
  g.font = `700 ${0.5 * px}px ${f.display}`;
  g.fillText("Company Background", W / 2, 9.6 * px);
  g.textAlign = "left";
  g.fillStyle = "rgba(40, 42, 46, 0.2)";
  let s = 1201;
  for (let i = 0; i < 15; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const last = i === 14;
    const len = last ? 0.45 : 0.86 + (s / 4294967296) * 0.14;
    g.fillRect(m + (i === 0 ? 0.9 * px : 0), (10.9 + i * 1.0) * px, (W - 2 * m) * Math.min(1, len) - (i === 0 ? 0.9 * px : 0), 0.2 * px);
  }
  return c;
}

/** The edge of a stack of paper: fine lines, a little uneven, repeated so the lines keep their size. */
export function paintEdge() {
  const [c, g] = make(4, 64);
  g.fillStyle = "#f4f1e9";
  g.fillRect(0, 0, 4, 64);
  let s = 10;
  for (let y = 0; y < 64; y += 2) {
    s = (s * 1664525 + 1013904223) >>> 0;
    g.fillStyle = `rgba(120, 110, 92, ${0.08 + (s / 4294967296) * 0.14})`;
    g.fillRect(0, y, 4, 1);
  }
  return c;
}

/** A one-pixel stand-in, so a printed material compiles with its map before the print is painted. */
export function blank(color: string) {
  const [c, g] = make(1, 1);
  g.fillStyle = color;
  g.fillRect(0, 0, 1, 1);
  return c;
}

