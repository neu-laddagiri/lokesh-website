import { CARD, PLATE, SHEET, SWITCHES, TRAY, switchX } from "./layout";
import { pen } from "@/components/v4/desk/kit/pen";

type Fonts = { display: string; mono: string };

const INK = "#161616";
const YELLOW = "#ffd21f";

/** Seeded noise, so the drawn (synthetic) views look the same on every visit. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function sheetCanvas(w: number, d: number, ppc: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(w * ppc);
  c.height = Math.round(d * ppc);
  const g = pen(c);
  g.scale(ppc, ppc); // draw in centimetres
  return [c, g] as const;
}

/**
 * One of the app's views, printed on a card. Drawn, not captured: every mark is synthetic, as in the app's demo data,
 * and no view carries a name, a message or a number from a real export.
 */
export function paintView(id: string, title: string, f: Fonts, ppc: number) {
  const [c, g] = sheetCanvas(SHEET.w, SHEET.d, ppc);
  g.fillStyle = "#fbfaf6";
  g.fillRect(0, 0, SHEET.w, SHEET.d);
  g.fillStyle = INK;
  g.font = `600 0.36px ${f.mono}`;
  g.textBaseline = "alphabetic";
  g.fillText(title, 0.5, 0.82);
  g.fillStyle = "rgba(22,22,22,0.45)";
  g.font = `500 0.26px ${f.mono}`;
  g.fillText("SYNTHETIC DEMO DATA", 0.5, SHEET.d - 0.4);
  const r = rng(id.length * 977 + id.charCodeAt(0));
  const area = { x: 0.5, y: 1.15, w: SHEET.w - 1, h: SHEET.d - 2.05 };

  if (id === "graph") {
    const nodes = Array.from({ length: 22 }, (_, k) => {
      const a = (k / 22) * Math.PI * 2 + r() * 0.3;
      const rad = 0.9 + r() * 1.6;
      return [area.x + area.w / 2 + Math.cos(a) * rad * 1.7, area.y + area.h / 2 + Math.sin(a) * rad * 0.95] as const;
    });
    const cx = area.x + area.w / 2;
    const cy = area.y + area.h / 2;
    g.strokeStyle = "rgba(22,22,22,0.35)";
    g.lineWidth = 0.025;
    for (const [x, y] of nodes) {
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(x, y);
      g.stroke();
    }
    for (let k = 0; k < 9; k++) {
      const a = nodes[Math.floor(r() * nodes.length)];
      const b = nodes[Math.floor(r() * nodes.length)];
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
      g.stroke();
    }
    for (const [x, y] of nodes) {
      g.fillStyle = r() > 0.75 ? YELLOW : INK;
      g.beginPath();
      g.arc(x, y, 0.09 + r() * 0.08, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = INK;
    g.beginPath();
    g.arc(cx, cy, 0.22, 0, Math.PI * 2);
    g.fill();
  } else if (id === "heat") {
    const cw = area.w / 24;
    const ch = area.h / 7;
    for (let d = 0; d < 7; d++) {
      for (let h = 0; h < 24; h++) {
        // A made-up evening-heavy pattern.
        const v = Math.max(0, Math.min(1, 0.15 + 0.7 * Math.exp(-((h - 21) ** 2) / 18) + 0.25 * Math.exp(-((h - 13) ** 2) / 10) + (r() - 0.5) * 0.3));
        g.fillStyle = `rgba(232, 168, 0, ${(0.08 + v * 0.85).toFixed(3)})`;
        g.fillRect(area.x + h * cw + 0.02, area.y + d * ch + 0.02, cw - 0.04, ch - 0.04);
      }
    }
  } else if (id === "time") {
    const n = 12;
    const bw = area.w / n;
    for (let k = 0; k < n; k++) {
      const v = 0.25 + 0.6 * Math.abs(Math.sin(k * 0.7 + 0.6)) + r() * 0.15;
      const hgt = Math.min(1, v) * area.h;
      g.fillStyle = k === 8 ? YELLOW : "rgba(22,22,22,0.78)";
      g.fillRect(area.x + k * bw + 0.08, area.y + area.h - hgt, bw - 0.16, hgt);
    }
    g.fillStyle = "rgba(22,22,22,0.4)";
    g.fillRect(area.x, area.y + area.h + 0.04, area.w, 0.02);
  } else if (id === "identity") {
    g.fillStyle = "rgba(22,22,22,0.16)";
    g.beginPath();
    g.arc(area.x + 1.3, area.y + 1.5, 1.05, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(22,22,22,0.7)";
    g.fillRect(area.x + 2.8, area.y + 0.7, 3.6, 0.36);
    g.fillStyle = "rgba(22,22,22,0.3)";
    for (let k = 0; k < 4; k++) g.fillRect(area.x + 2.8, area.y + 1.35 + k * 0.48, 2.6 + r() * 2.2, 0.2);
  } else if (id === "dms") {
    let y = area.y + 0.1;
    for (let k = 0; k < 5; k++) {
      const mine = k % 2 === 1;
      const w = 2.2 + r() * 2.6;
      const x = mine ? area.x + area.w - w : area.x;
      g.fillStyle = mine ? YELLOW : "rgba(22,22,22,0.14)";
      g.beginPath();
      g.roundRect(x, y, w, 0.62, 0.3);
      g.fill();
      y += 0.78;
    }
  } else if (id === "search") {
    g.strokeStyle = "rgba(22,22,22,0.6)";
    g.lineWidth = 0.04;
    g.beginPath();
    g.roundRect(area.x, area.y + 0.05, area.w, 0.7, 0.35);
    g.stroke();
    g.beginPath();
    g.arc(area.x + 0.45, area.y + 0.4, 0.17, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "rgba(22,22,22,0.25)";
    for (let k = 0; k < 4; k++) g.fillRect(area.x, area.y + 1.15 + k * 0.62, 3 + r() * 4.5, 0.24);
  }
  return c;
}

/** The card that may leave: the parsed analysis only, as small marks of its three views. */
export function paintCard(f: Fonts, ppc: number) {
  const [c, g] = sheetCanvas(CARD.w, CARD.d, ppc);
  g.fillStyle = "#fffdf6";
  g.fillRect(0, 0, CARD.w, CARD.d);
  g.fillStyle = YELLOW;
  g.fillRect(0, 0, CARD.w, 0.34);
  g.fillStyle = INK;
  g.font = `700 0.36px ${f.mono}`;
  g.fillText("PARSED ANALYSIS", 0.36, 1.0);
  g.font = `500 0.24px ${f.mono}`;
  g.fillStyle = "rgba(22,22,22,0.62)";
  g.fillText("NO ZIP  ·  NO MEDIA  ·  NO FULL MESSAGES", 0.36, CARD.d - 0.36);
  // three little marks: graph, heat, bars
  const y = 1.45;
  g.fillStyle = "rgba(22,22,22,0.8)";
  for (let k = 0; k < 6; k++) {
    g.beginPath();
    g.arc(0.7 + Math.cos(k) * 0.42, y + 0.65 + Math.sin(k) * 0.42, 0.07, 0, Math.PI * 2);
    g.fill();
  }
  for (let d = 0; d < 4; d++) for (let h = 0; h < 6; h++) {
    g.fillStyle = `rgba(232,168,0,${0.2 + ((d * 7 + h * 3) % 10) / 14})`;
    g.fillRect(2.0 + h * 0.3, y + 0.1 + d * 0.3, 0.26, 0.26);
  }
  for (let k = 0; k < 5; k++) {
    const hgt = 0.35 + ((k * 37) % 10) / 12;
    g.fillStyle = "rgba(22,22,22,0.78)";
    g.fillRect(4.1 + k * 0.32, y + 1.25 - hgt, 0.22, hgt);
  }
  return c;
}

/** The switch plate: three opt-ins, each OFF unless you turn it on. */
export function paintPlate(f: Fonts, ppc: number) {
  const [c, g] = sheetCanvas(PLATE.w, PLATE.d, ppc);
  g.fillStyle = "#f1efe9";
  g.fillRect(0, 0, PLATE.w, PLATE.d);
  g.fillStyle = INK;
  g.font = `700 0.34px ${f.mono}`;
  g.fillText("ONLY IF YOU OPT IN", 0.45, 0.72);
  g.textAlign = "center";
  SWITCHES.forEach((s, k) => {
    const x = switchX(k) - (PLATE.x - PLATE.w / 2);
    g.font = `600 0.3px ${f.mono}`;
    g.fillStyle = INK;
    g.fillText(s.label, x, PLATE.d - 0.45);
    g.font = `500 0.24px ${f.mono}`;
    g.fillStyle = "rgba(22,22,22,0.6)";
    g.fillText("OFF", x - 1.05, 2.75);
    g.fillText("ON", x + 1.05, 2.75);
  });
  return c;
}

/** The tray outside the box, where an opted-in card lands. */
export function paintTray(f: Fonts, ppc: number) {
  const [c, g] = sheetCanvas(TRAY.w, TRAY.d, ppc);
  g.fillStyle = "#e9e6de";
  g.fillRect(0, 0, TRAY.w, TRAY.d);
  g.fillStyle = "rgba(22,22,22,0.7)";
  g.font = `600 0.3px ${f.mono}`;
  g.fillText("CLOUD SAVE", 0.45, 0.7);
  g.font = `500 0.24px ${f.mono}`;
  g.fillStyle = "rgba(22,22,22,0.5)";
  g.fillText("SUPABASE", 0.45, 1.08);
  return c;
}
