import { grain } from "@/components/v4/desk/kit/grain";
import { pen } from "@/components/v4/desk/kit/pen";
import { BOARD, CHART, RULE, RULE_SPAN, X, Z } from "./layout";

type Fonts = { display: string; mono: string };

const INK = "#161616";
const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

/**
 * The board's printed face: fourteen rows (1st at the top), the spending scale, and the titles. The canvas maps edge
 * to edge onto the board's top, canvas top toward the far edge. `ppc` = canvas pixels per centimetre.
 */
export function paintBoard(fonts: Fonts, ppc: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(BOARD.w * ppc);
  c.height = Math.round(BOARD.d * ppc);
  const g = pen(c);
  const px = (x: number) => (x - BOARD.x0) * ppc;
  const pz = (z: number) => (z - BOARD.z0) * ppc;
  const cm = (v: number) => v * ppc;

  // Paper.
  g.fillStyle = "#f7f4ec";
  g.fillRect(0, 0, c.width, c.height);

  // Rows: every other one a shade darker, hairlines between.
  for (let p = 1; p <= 14; p++) {
    if (p % 2 === 0) {
      g.fillStyle = "rgba(60, 48, 30, 0.035)";
      g.fillRect(px(CHART.x0), pz(Z(p - 0.5)), px(CHART.x1) - px(CHART.x0), cm(2.1));
    }
  }
  g.strokeStyle = "rgba(22, 22, 22, 0.2)";
  g.lineWidth = Math.max(1, cm(0.025));
  for (let p = 0; p <= 14; p++) {
    const y = pz(Z(p + 0.5));
    g.beginPath();
    g.moveTo(px(CHART.x0), y);
    g.lineTo(px(CHART.x1), y);
    g.stroke();
  }

  // Every $50M, a faint upright, as in the report's chart.
  g.strokeStyle = "rgba(22, 22, 22, 0.13)";
  for (let s = 100; s <= 300; s += 50) {
    g.beginPath();
    g.moveTo(px(X(s)), pz(CHART.z0));
    g.lineTo(px(X(s)), pz(CHART.z1));
    g.stroke();
  }
  // The chart's frame.
  g.strokeStyle = "rgba(22, 22, 22, 0.55)";
  g.lineWidth = Math.max(1, cm(0.04));
  g.strokeRect(px(CHART.x0), pz(CHART.z0), px(CHART.x1) - px(CHART.x0), pz(CHART.z1) - pz(CHART.z0));

  // Row names.
  g.fillStyle = INK;
  g.textAlign = "right";
  g.textBaseline = "middle";
  g.font = `600 ${cm(0.62)}px ${fonts.mono}`;
  for (let p = 1; p <= 14; p++) g.fillText(ordinal(p), px(CHART.x0 - 0.55), pz(Z(p)) + cm(0.03));

  // Axis names.
  g.save();
  g.translate(px(BOARD.x0 + 1.45), pz((CHART.z0 + CHART.z1) / 2));
  g.rotate(-Math.PI / 2);
  g.textAlign = "center";
  g.font = `600 ${cm(0.46)}px ${fonts.mono}`;
  spaced(g, "FINAL SEC STANDING  ·  1ST IS BEST", 0, 0, cm(0.08));
  g.restore();

  // The spending scale along the bottom.
  const base = pz(CHART.z1 + 0.55);
  g.strokeStyle = INK;
  g.lineWidth = Math.max(1, cm(0.045));
  g.beginPath();
  g.moveTo(px(CHART.x0), base);
  g.lineTo(px(CHART.x1), base);
  g.stroke();
  g.textAlign = "center";
  g.textBaseline = "top";
  for (let s = 70; s <= 300; s += 10) {
    const major = s % 50 === 0;
    g.lineWidth = Math.max(1, cm(major ? 0.045 : 0.03));
    g.beginPath();
    g.moveTo(px(X(s)), base);
    g.lineTo(px(X(s)), base + cm(major ? 0.62 : 0.32));
    g.stroke();
    if (major) {
      g.font = `600 ${cm(0.56)}px ${fonts.mono}`;
      g.fillText(`$${s}M`, px(X(s)), base + cm(0.85));
    }
  }
  g.font = `600 ${cm(0.46)}px ${fonts.mono}`;
  spaced(g, "TOTAL ATHLETIC DEPARTMENT SPENDING, $ MILLIONS", px((CHART.x0 + CHART.x1) / 2), base + cm(2.35), cm(0.08));

  // Title block.
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  g.font = `800 ${cm(1.25)}px ${fonts.display}`;
  g.fillText("SEC FOOTBALL, 2020 TO 2024", px(CHART.x0), pz(CHART.z0 - 2.55));
  g.font = `500 ${cm(0.6)}px ${fonts.display}`;
  g.fillStyle = "rgba(22, 22, 22, 0.78)";
  g.fillText("70 program-seasons: what each spent, and where it finished", px(CHART.x0), pz(CHART.z0 - 1.25));
  g.textAlign = "right";
  g.font = `600 ${cm(0.4)}px ${fonts.mono}`;
  spaced(g, "MGSC 2301  ·  BUSINESS STATISTICS", px(CHART.x1), pz(CHART.z0 - 2.62), cm(0.06), "right");
  g.font = `500 ${cm(0.38)}px ${fonts.mono}`;
  g.fillStyle = "rgba(22, 22, 22, 0.62)";
  g.fillText("One pin per program-season, where Chart 5 of our report plots it", px(CHART.x1), pz(BOARD.z1 - 0.75));

  grain(g, c.width, c.height, 7, 7);
  return c;
}

/** Letter-spaced text (canvas letterSpacing is not everywhere yet). */
function spaced(g: CanvasRenderingContext2D, text: string, x: number, y: number, gap: number, align: "center" | "right" = "center") {
  const widths = [...text].map((ch) => g.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (text.length - 1);
  const keep = g.textAlign;
  g.textAlign = "left";
  let at = align === "center" ? x - total / 2 : x - total;
  [...text].forEach((ch, i) => {
    g.fillText(ch, at, y);
    at += widths[i] + gap;
  });
  g.textAlign = keep;
}

/** The straightedge's face: brushed steel with an engraved centre line and centimetre ticks along both edges. */
export function paintRule(ppc: number) {
  const len = RULE_SPAN.u1 - RULE_SPAN.u0;
  const c = document.createElement("canvas");
  c.width = Math.round(len * ppc);
  c.height = Math.max(16, Math.round(RULE.w * ppc));
  const g = pen(c);
  g.fillStyle = "#f2f3f4";
  g.fillRect(0, 0, c.width, c.height);
  // Brushing: faint streaks along the length.
  for (let i = 0; i < c.height; i += 2) {
    g.fillStyle = `rgba(90, 96, 104, ${0.03 + 0.05 * Math.abs(Math.sin(i * 12.9898))})`;
    g.fillRect(0, i, c.width, 1);
  }
  g.fillStyle = "#3a3d42";
  const mid = c.height / 2;
  g.fillRect(0, mid - Math.max(1, ppc * 0.025), c.width, Math.max(2, ppc * 0.05));
  for (let u = 0; u <= len; u += 1) {
    const x = u * ppc;
    const tall = u % 5 === 0 ? 0.32 : 0.18;
    g.fillRect(x, 0, Math.max(1, ppc * 0.03), tall * ppc);
    g.fillRect(x, c.height - tall * ppc, Math.max(1, ppc * 0.03), tall * ppc);
  }
  return c;
}
