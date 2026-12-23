/**
 * Canvas painters for "The call". 100 px per centimetre, like the hero's
 * painters, so print scales with the object. The gauge prints a true axis:
 * home minus away, yellow cards per match, from AXIS.min to AXIS.max.
 */
import type { DeskFonts } from "../../desk/paint";
import { AXIS, GAUGE, axisX } from "./call-data";
import { pen } from "@/components/v4/desk/kit/pen";

const PX = 100;
const INK = "#121315";
const RED = "#d3271d";

function make(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  const g = pen(c);
  return [c, g] as const;
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function spaced(g: CanvasRenderingContext2D, text: string, x: number, y: number, tracking: number) {
  let cx = x;
  for (const ch of text) {
    g.fillText(ch, cx, y);
    cx += g.measureText(ch).width + tracking;
  }
  return cx;
}

/** "−0.40", "0", "+0.20" with a true minus sign. */
function tickLabel(v: number) {
  if (Math.abs(v) < 1e-9) return "0";
  return (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2);
}

/** Top face of the gauge beam (GAUGE.length x GAUGE.width cm). */
export function paintGaugeScale(f: DeskFonts) {
  const W = GAUGE.length * PX;
  const H = GAUGE.width * PX;
  const [c, g] = make(W, H);

  // Satin stainless: a soft gradient across the bar, faint lengthwise brushing, grain.
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, "#d9dcdf");
  grd.addColorStop(0.5, "#c9cdd1");
  grd.addColorStop(1, "#d5d8db");
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  const r = rng(41);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.03)";
    g.fillRect(0, r() * H, W, 1 + r() * 1.5);
  }

  const px = (v: number) => (axisX(v) + GAUGE.length / 2) * PX;

  // Ticks hang from the back edge: every 0.01, longer every 0.05 and 0.10.
  g.fillStyle = INK;
  const steps = Math.round((AXIS.max - AXIS.min) * 100);
  for (let i = 0; i <= steps; i++) {
    const v = AXIS.min + i / 100;
    const major = i % 10 === 0;
    const mid = i % 5 === 0;
    const len = major ? 104 : mid ? 70 : 44;
    const w = major ? 7 : 4;
    g.fillRect(px(v) - w / 2, 0, w, len);
  }

  // Labels on the majors, set big enough to read on a phone. -0.30 sits under
  // the clamp's jaw, so the HTML label carries it.
  g.font = `700 84px ${f.mono}`;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  for (const v of [-0.4, -0.2, -0.1, 0.1, 0.2]) {
    g.fillStyle = INK;
    g.fillText(tickLabel(v), px(v), 206);
  }

  // The zero line: painted red across the full width, with its label.
  const z = px(0);
  g.fillStyle = RED;
  g.fillRect(z - 8, 0, 16, H);
  g.font = `800 96px ${f.mono}`;
  g.fillText("0", z + 52, 210);

  // Small print in the lower band, clear of the clamp's jaws.
  g.textAlign = "left";
  g.fillStyle = "#3c3e42";
  g.font = `600 26px ${f.mono}`;
  spaced(g, "HOME MINUS AWAY", 40, 296, 4);
  spaced(g, "YELLOW CARDS PER MATCH", px(0.06) + 80, 296, 4);
  return c;
}

/** Top of the yellow cursor that marks the estimate: a hairline across the bar. */
export function paintMarkerTop() {
  const W = GAUGE.marker.w * PX;
  const H = GAUGE.marker.d * PX;
  const [c, g] = make(W, H);
  g.fillStyle = "#ffcf00";
  g.fillRect(0, 0, W, H);
  const r = rng(7);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.08)" : "rgba(120,80,0,0.06)";
    g.fillRect(r() * W, r() * H, 2, 2);
  }
  g.fillStyle = INK;
  g.fillRect(W / 2 - 2.5, 0, 5, H);
  // Arrowheads at both edges point at the hairline.
  const tri = (y: number, dir: 1 | -1) => {
    g.beginPath();
    g.moveTo(W / 2 - 16, y);
    g.lineTo(W / 2 + 16, y);
    g.lineTo(W / 2, y + dir * 22);
    g.closePath();
    g.fill();
  };
  tri(0, 1);
  tri(H, -1);
  return c;
}

/** Engraving on the clamp's front rail: what the clamp spans. */
export function paintClampRail(f: DeskFonts, lengthCm: number, widthCm: number) {
  const W = Math.round(lengthCm * PX);
  const H = Math.round(widthCm * PX);
  const [c, g] = make(W, H);
  g.fillStyle = "#1c1d21";
  g.fillRect(0, 0, W, H);
  const r = rng(13);
  for (let i = 0; i < 500; i++) {
    g.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.025)" : "rgba(0,0,0,0.05)";
    g.fillRect(r() * W, r() * H, 2, 2);
  }
  g.fillStyle = "rgba(232,230,223,0.78)";
  g.font = `600 ${Math.round(H * 0.42)}px ${f.mono}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const label = "95% INTERVAL";
  // Letter-spaced, centred.
  let total = 0;
  for (const ch of label) total += g.measureText(ch).width + 6;
  g.textAlign = "left";
  spaced(g, label, (W - total) / 2, H / 2 + 2, 6);
  return c;
}
