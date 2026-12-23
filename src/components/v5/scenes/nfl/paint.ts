import { ARC, METER, MIDWAY_R, needleAngle } from "./layout";
import { pen } from "@/components/v4/desk/kit/pen";

type Fonts = { display: string; mono: string };

/** A binder's spine: a cream label in a clear holder with the season, and a finger hole near the foot. */
export function paintSpine(year: number, f: Fonts, ppc: number, w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(w * ppc);
  c.height = Math.round(h * ppc);
  const g = pen(c);
  g.scale(ppc, ppc);
  g.fillStyle = "#2b2c30";
  g.fillRect(0, 0, w, h);
  // Label holder.
  g.fillStyle = "#f3efe5";
  g.fillRect(0.55, 3, w - 1.1, 9.5);
  g.strokeStyle = "rgba(255,255,255,0.28)";
  g.lineWidth = 0.06;
  g.strokeRect(0.45, 2.9, w - 0.9, 9.7);
  g.fillStyle = "#161616";
  g.textAlign = "center";
  g.font = `600 0.42px ${f.mono}`;
  g.fillText("SEASON", w / 2, 4.1);
  g.save();
  g.translate(w / 2, 8.2);
  g.rotate(-Math.PI / 2);
  g.font = `850 2.1px ${f.display}`;
  g.textBaseline = "middle";
  g.fillText(String(year), 0, 0);
  g.restore();
  // Finger hole.
  g.fillStyle = "#161618";
  g.beginPath();
  g.arc(w / 2, h - 3.2, 1.05, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#3c3d42";
  g.lineWidth = 0.12;
  g.stroke();
  return c;
}

/** The meter's face: an arc from -1 to 1, ticks every 0.1. */
export function paintMeter(f: Fonts, ppc: number) {
  const w = METER.w - 1.2;
  const h = METER.h - 1.2;
  const c = document.createElement("canvas");
  c.width = Math.round(w * ppc);
  c.height = Math.round(h * ppc);
  const g = pen(c);
  g.scale(ppc, ppc);
  g.fillStyle = "#f6f2e8";
  g.fillRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h - 1.3;
  const R = 6.6;
  g.strokeStyle = "#161616";
  g.lineWidth = 0.05;
  g.beginPath();
  g.arc(cx, cy, R, -Math.PI / 2 - ARC / 2, -Math.PI / 2 + ARC / 2);
  g.stroke();
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let k = -10; k <= 10; k++) {
    const r = k / 10;
    const a = -Math.PI / 2 + needleAngle(r);
    const major = k % 5 === 0;
    const len = major ? 0.7 : 0.38;
    g.lineWidth = major ? 0.07 : 0.04;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
    g.lineTo(cx + Math.cos(a) * (R - len), cy + Math.sin(a) * (R - len));
    g.stroke();
    if (major) {
      g.fillStyle = "#161616";
      g.font = `600 0.5px ${f.mono}`;
      const label = r === 0 ? "0" : r > 0 ? `+${r}` : `−${-r}`;
      g.fillText(label, cx + Math.cos(a) * (R - 1.35), cy + Math.sin(a) * (R - 1.35));
    }
  }
  // The midway reading, marked on the scale in the accent colour.
  const a = -Math.PI / 2 + needleAngle(MIDWAY_R);
  g.strokeStyle = "#e8b400";
  g.lineWidth = 0.14;
  g.beginPath();
  g.arc(cx, cy, R + 0.25, a - 0.035, a + 0.035);
  g.stroke();
  g.fillStyle = "#161616";
  g.font = `700 0.44px ${f.mono}`;
  g.fillText("CORRELATION", cx, cy - 3.1);
  g.font = `500 0.36px ${f.mono}`;
  g.fillStyle = "rgba(22,22,22,0.7)";
  g.fillText("QB SPENDING  ×  WIN %", cx, cy - 2.45);
  g.fillText("MIDWAY CHECK", cx, cy - 1.85);
  return c;
}
