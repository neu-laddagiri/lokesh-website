import { AF3116, EX, fmt } from "@/lib/v5/af3116";
import { BASE, BEAM, CARD, CARD_ROWS, DIAL, DIAL_FACE, PER_DEGREE, RAIL, STOP, TRAY, DISH, cardRowS, unitX } from "./layout";

export type Fonts = { display: string; mono: string };

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** A canvas at the size its print will be (a texture's storage is allocated once, at its first upload). */
export function canvasOf(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  return c;
}

/* ---------------------------------------------------------------- the base: birch, with the rail's scale etched */

const BIRCH = "#e2d5b8";
const ETCH = "rgba(78, 46, 20, 0.86)";
const BURN = "rgba(120, 72, 32, 0.4)";

export const baseCanvas = (ppc: number) => canvasOf(BASE.w * ppc, BASE.d * ppc);

/**
 * The base's top seen from above (the canvas's top edge is the base's back), at ppc pixels a centimetre: a faint grain,
 * corner marks, the rail's ticks and numbers, and what the tray and the dish hold. Without fonts yet, the wood and the
 * marks.
 */
export function paintBase(c: HTMLCanvasElement, f: Fonts | null, ppc: number) {
  const g = c.getContext("2d")!;
  g.setTransform(ppc, 0, 0, ppc, (BASE.w / 2) * ppc, (BASE.d / 2) * ppc);
  g.fillStyle = BIRCH;
  g.fillRect(-BASE.w / 2, -BASE.d / 2, BASE.w, BASE.d);
  const rnd = seeded(3116);
  for (let k = 0; k < 160; k++) {
    const z = -BASE.d / 2 + rnd() * BASE.d;
    const dark = rnd() < 0.5;
    g.strokeStyle = dark ? `rgba(150, 110, 60, ${0.04 + rnd() * 0.06})` : `rgba(255, 246, 225, ${0.05 + rnd() * 0.08})`;
    g.lineWidth = 0.03 + rnd() * 0.12;
    g.beginPath();
    const amp = 0.05 + rnd() * 0.25;
    const ph = rnd() * 6.28;
    const wl = 9 + rnd() * 20;
    for (let x = -BASE.w / 2; x <= BASE.w / 2; x += 1.5) {
      const y = z + Math.sin(x / wl + ph) * amp;
      if (x === -BASE.w / 2) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  for (let k = 0; k < 40; k++) {
    g.fillStyle = `rgba(140, 96, 50, ${0.08 + rnd() * 0.1})`;
    g.beginPath();
    g.ellipse(-BASE.w / 2 + rnd() * BASE.w, -BASE.d / 2 + rnd() * BASE.d, 0.25 + rnd() * 0.5, 0.04 + rnd() * 0.05, 0, 0, Math.PI * 2);
    g.fill();
  }
  const rule = (x0: number, z0: number, x1: number, z1: number, w = 0.05) => {
    g.strokeStyle = ETCH;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x0, z0);
    g.lineTo(x1, z1);
    g.stroke();
  };
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * (BASE.w / 2 - 1.6);
      const z = sz * (BASE.d / 2 - 1.6);
      rule(x - 0.5, z, x + 0.5, z, 0.04);
      rule(x, z - 0.5, x, z + 0.5, 0.04);
    }
  }
  // The rail's ticks, in front of it: every 10 units, long at 0, 50 and 100.
  const tz = RAIL.z + 0.95;
  for (let u = 0; u <= RAIL.max; u += 10) rule(unitX(u), tz, unitX(u), tz + (u % 50 === 0 ? 0.75 : 0.45), 0.06);
  for (let u = 5; u < RAIL.max; u += 10) rule(unitX(u), tz, unitX(u), tz + 0.25, 0.04);
  if (!f) return c;

  const etch = (text: string, x: number, z: number, size: number, weight = 600, align: CanvasTextAlign = "center", font = f.display) => {
    g.font = `${weight} ${size}px ${font}`;
    g.textAlign = align;
    g.textBaseline = "alphabetic";
    g.shadowColor = BURN;
    g.shadowBlur = 0.06 * ppc;
    g.fillStyle = ETCH;
    g.fillText(text, x, z);
    g.shadowBlur = 0;
  };
  for (let u = 0; u <= RAIL.max; u += 20) etch(String(u), unitX(u), tz + 1.75, 0.68, 650, "center", f.mono);
  etch("Units sold", RAIL.x0 - 0.2, RAIL.z - 1.25, 0.78, 650, "left");
  etch("Variable costs", TRAY.x, TRAY.z + 6.7, 0.82, 650);
  etch(`Sales, at ${EX.price} a unit`, DISH.x, DISH.z + 6.7, 0.82, 650);
  return c;
}

/* ---------------------------------------------------------------- the dial */

export const DIAL_PPC = 72;
export const dialCanvas = () => canvasOf(DIAL_FACE.w * DIAL_PPC, (DIAL_FACE.y1 - DIAL_FACE.y0) * DIAL_PPC);

/**
 * The dial's face: an arc scale about the pivot (below the face), a tick a degree, every 100 of difference between the
 * pans; numbers every 600; the zero in yellow. The needle leans toward the heavier pan.
 */
export function paintDial(c: HTMLCanvasElement, f: Fonts | null) {
  const g = c.getContext("2d")!;
  const k = DIAL_PPC;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#f3efe5";
  g.fillRect(0, 0, c.width, c.height);
  // Face cm to canvas: x across from the middle, y up from the pivot.
  g.setTransform(k, 0, 0, -k, (DIAL_FACE.w / 2) * k, DIAL_FACE.y1 * k);
  const at = (deg: number, r: number) => {
    const a = (deg * Math.PI) / 180;
    return [-r * Math.sin(a), r * Math.cos(a)] as const;
  };
  const INK = "#1c1c1d";
  const R = BEAM.needle - 0.15;
  g.strokeStyle = INK;
  g.lineWidth = 0.045;
  g.beginPath();
  g.arc(0, 0, R, Math.PI / 2 - (STOP * Math.PI) / 180, Math.PI / 2 + (STOP * Math.PI) / 180);
  g.stroke();
  for (let d = -STOP * PER_DEGREE; d <= STOP * PER_DEGREE; d += PER_DEGREE) {
    const deg = d / PER_DEGREE;
    const major = d % 600 === 0;
    const [x0, y0] = at(deg, R);
    const [x1, y1] = at(deg, R - (major ? 0.95 : d % 200 === 0 ? 0.6 : 0.42));
    g.lineWidth = major ? 0.07 : 0.04;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  }
  // Zero: a yellow wedge inside the scale, pointing up at it.
  const [zx, zy] = at(0, R - 1.05);
  g.fillStyle = "#e8b400";
  g.beginPath();
  g.moveTo(zx, zy + 0.05);
  g.lineTo(zx - 0.42, zy - 0.74);
  g.lineTo(zx + 0.42, zy - 0.74);
  g.closePath();
  g.fill();
  if (!f) return c;
  // Text upright: back to canvas axes at each label.
  const text = (s: string, deg: number, r: number, size: number, weight = 650, font = f.display) => {
    const [x, y] = at(deg, r);
    g.save();
    g.translate(x, y);
    g.scale(1, -1);
    g.rotate((-deg * Math.PI) / 180);
    g.font = `${weight} ${size}px ${font}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = INK;
    g.fillText(s, 0, 0);
    g.restore();
  };
  // Numbers outside the arc, every 600, where the needle never covers them.
  for (let d = -1200; d <= 1200; d += 600) text(d === 0 ? "0" : fmt(d), d / PER_DEGREE, R + 0.68, 0.6, 700, f.mono);
  text("DIFFERENCE", 0, DIAL.r0 + 1.9, 0.46, 700, f.mono);
  return c;
}

/* ---------------------------------------------------------------- the syllabus card */

export const CARD_PPC = 52;
export const cardCanvas = () => canvasOf(CARD.w * CARD_PPC, CARD.h * CARD_PPC);

/** The card's face: the course, its six syllabus topics (one a row, where layout.ts puts them) and two notes. */
export function paintCard(c: HTMLCanvasElement, f: Fonts | null) {
  const g = c.getContext("2d")!;
  const k = CARD_PPC;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#f6f3ea";
  g.fillRect(0, 0, c.width, c.height);
  // Card cm: x from the left edge, s up from the foot.
  g.setTransform(k, 0, 0, k, 0, CARD.h * k);
  const INK = "#1b1b1c";
  const MUTED = "rgba(27, 27, 28, 0.62)";
  const left = 0.9;
  const right = CARD.w - 0.7;
  const rule = (s: number) => {
    g.fillStyle = "rgba(27, 27, 28, 0.35)";
    g.fillRect(left, -s, right - left, 0.03);
  };
  if (!f) return c;
  const line = (text: string, x: number, s: number, size: number, weight: number, color = INK, align: CanvasTextAlign = "left", font = f.display) => {
    g.font = `${weight} ${size}px ${font}`;
    g.textAlign = align;
    g.textBaseline = "alphabetic";
    g.fillStyle = color;
    g.fillText(text, x, -s);
  };
  line(AF3116.code, left, 8.45, 0.86, 800);
  g.font = `800 0.86px ${f.display}`;
  const codeW = g.measureText(AF3116.code).width;
  line(AF3116.title, left + codeW + 0.4, 8.45, 0.62, 650);
  line(`Taken as ${AF3116.takenAs}, American College of Greece, ${AF3116.term}`, left, 7.65, 0.36, 550, MUTED);
  rule(7.3);
  line("SYLLABUS TOPICS", left, CARD_ROWS.first + 0.62, 0.28, 700, MUTED, "left", f.mono);
  AF3116.topics.forEach((t, i) => {
    const s = cardRowS(i) - 0.15;
    line(String(i + 1), left, s, 0.4, 700, INK, "left", f.mono);
    line(t.card, left + 0.62, s, 0.4, 560);
  });
  rule(1.95);
  line(`${AF3116.exams} exams: one hour, then two`, left, 1.25, 0.32, 600, MUTED);
  line("Figures on the balance are examples", right, 1.25, 0.32, 600, MUTED, "right");
  return c;
}

/* ---------------------------------------------------------------- the coins' faces */

export const COIN_PX = 256;
export const coinCanvas = () => canvasOf(COIN_PX, COIN_PX);

/** A coin's face, ink on white (the material tints it): a ring inside the rim and "10". */
export function paintCoin(c: HTMLCanvasElement, f: Fonts | null) {
  const g = c.getContext("2d")!;
  const n = COIN_PX;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, n, n);
  g.strokeStyle = "rgba(40, 40, 40, 0.55)";
  g.lineWidth = n * 0.018;
  g.beginPath();
  g.arc(n / 2, n / 2, n * 0.4, 0, Math.PI * 2);
  g.stroke();
  if (!f) return c;
  g.fillStyle = "rgba(30, 30, 30, 0.78)";
  g.font = `800 ${Math.round(n * 0.34)}px ${f.display}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(String(EX.coin), n / 2, n * 0.53);
  return c;
}

/* ---------------------------------------------------------------- the lump sums' labels */

/** A cell of the blocks' atlas, in pixels: x, y, w, h. */
export type Cell = readonly [number, number, number, number];
export const ATLAS = { w: 1088, h: 1024, ppc: 80 } as const;

export const GRAPHITE = "#3b3e44";
export const WHITE = "#ebe8e0";

export type BlockPrint = { name: string; value: number; dark: boolean; w: number; h: number; cell: Cell };

/**
 * Where each block's front print lives: two columns of cells 528 px wide (6.6 cm at 80 px a centimetre), each as tall as
 * its face. The ids match loads.ts.
 */
export const PRINTS: Readonly<Record<string, BlockPrint>> = (() => {
  const w = 6.6;
  const col = (x: number, list: readonly [string, string, number, boolean, number][]) => {
    let y = 0;
    return list.map(([id, name, value, dark, h]) => {
      const cell: Cell = [x, y, Math.round(w * ATLAS.ppc), Math.round(h * ATLAS.ppc)];
      y += cell[3] + 8;
      return [id, { name, value, dark, w, h, cell }] as const;
    });
  };
  return Object.fromEntries([
    ...col(0, [
      ["make", "Make", EX.make, false, EX.make / 500 - 0.36],
      ["buy", "Buy", EX.buy, false, EX.buy / 500 - 0.36],
    ]),
    ...col(552, [
      ["fixed", "Fixed costs", EX.fixed, true, EX.fixed / 500 - 0.36],
      ["over", "Fixed overhead", EX.overhead, true, EX.overhead / 500 - 0.36],
      ["slab", "", EX.slab, false, EX.slab / 500 - 0.16],
      ["actual", "Actual", EX.actual, false, EX.actual / 500 - 0.36],
    ]),
  ]);
})();

export const atlasCanvas = () => canvasOf(ATLAS.w, ATLAS.h);

/** Every block's front, painted in its cell on the block's own colour, so the print sits on the face unseen. */
export function paintAtlas(c: HTMLCanvasElement, f: Fonts | null) {
  const g = c.getContext("2d")!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = WHITE;
  g.fillRect(0, 0, c.width, c.height);
  for (const p of Object.values(PRINTS)) {
    const [x, y, w, h] = p.cell;
    g.fillStyle = p.dark ? GRAPHITE : WHITE;
    g.fillRect(x - 4, y - 4, w + 8, h + 8);
    if (!f) continue;
    const ink = p.dark ? "#efe9dc" : "#1d1d1f";
    g.fillStyle = ink;
    g.textBaseline = "alphabetic";
    if (!p.name) {
      // A budget slab: its value, small, at the right.
      g.font = `700 ${Math.round(h * 0.78)}px ${f.mono}`;
      g.textAlign = "right";
      g.fillText(fmt(p.value), x + w - 0.3 * ATLAS.ppc, y + h * 0.86);
      continue;
    }
    // The name over the amount, at the top of the face, as large as the face allows.
    const k = ATLAS.ppc;
    const nameSize = Math.min(0.72, p.h * 0.28);
    const valueSize = Math.min(1.45, p.h * 0.5);
    const nameBase = nameSize * 1.45;
    g.textAlign = "left";
    g.font = `650 ${Math.round(nameSize * k)}px ${f.display}`;
    g.fillText(p.name, x + 0.35 * k, y + nameBase * k);
    g.font = `800 ${Math.round(valueSize * k)}px ${f.display}`;
    g.fillText(fmt(p.value), x + 0.3 * k, y + (nameBase + valueSize * 1.05) * k);
  }
  return c;
}
