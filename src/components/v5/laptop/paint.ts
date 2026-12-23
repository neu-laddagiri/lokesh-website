import type { DeskFonts } from "@/components/v4/desk/paint";
import keyboard from "./keyboard.json";
import { FKEYS, ROWS, SKILL_USE, usesSkill, type ScreenRow } from "./laptop-data";

/* ---------------------------------------------------------------- the screen */

/** The screen's layout, in units; the canvas behind it is SCREEN_PX, 1.6 times sharper. */
export const SCREEN = { w: 1280, h: 800 } as const;
export const SCREEN_PX = { w: 2048, h: 1280 } as const;
const PAD_X = 60;
const LIST_Y = 136;
const FOOTER = 50;
const COLS = 2;
const COL_GAP = 36;
const COL_W = (SCREEN.w - 2 * PAD_X - COL_GAP * (COLS - 1)) / COLS;
/** Projects per column, top to bottom, then the next column. */
const PER_COL = Math.ceil(ROWS.length / COLS);
const ROW_H = Math.min(64, Math.floor((SCREEN.h - LIST_Y - FOOTER) / PER_COL));
const ICON = Math.round(ROW_H * 0.66);

export type ScreenState = {
  hover: number;
  selected: number;
  skill: string | null;
  dark: boolean;
};

const colX = (c: number) => PAD_X + c * (COL_W + COL_GAP);

/** Each project's place on the screen, as u (right) and v (up), 0 to 1: the middle of its title. */
export const ROW_UV: readonly { u: number; v: number }[] = ROWS.map((_, i) => {
  const c = Math.floor(i / PER_COL);
  const r = i % PER_COL;
  return { u: (colX(c) + COL_W * 0.45) / SCREEN.w, v: 1 - (LIST_Y + (r + 0.5) * ROW_H) / SCREEN.h };
});

/** Which project is under a point of the screen (u right, v up, both 0 to 1), or -1. */
export function rowAt(u: number, v: number): number {
  const x = u * SCREEN.w;
  const y = (1 - v) * SCREEN.h;
  const c = Math.floor((x - PAD_X + COL_GAP / 2) / (COL_W + COL_GAP));
  if (c < 0 || c >= COLS || x < PAD_X - 14 || x > SCREEN.w - PAD_X + 14) return -1;
  const r = Math.floor((y - LIST_Y) / ROW_H);
  if (r < 0 || r >= PER_COL) return -1;
  const i = c * PER_COL + r;
  return i < ROWS.length ? i : -1;
}

const ink = (dark: boolean) => (dark ? "#efece5" : "#131313");
const muted = (dark: boolean) => (dark ? "#a3a19b" : "#55534d");

/** The kinds' colours, the same as the drawer's dividers. */
const KIND_TILE: Record<string, { fill: string; glyph: string }> = {
  analysis: { fill: "#ffd21f", glyph: "#161616" },
  consulting: { fill: "#e2302a", glyph: "#fbf8f0" },
  research: { fill: "#2f6fe4", glyph: "#fbf8f0" },
  apps: { fill: "#1f9d6b", glyph: "#fbf8f0" },
};

/** A kind's icon in a rounded tile: bars for analysis, a target for strategy, a page for research, a window for apps. */
function kindIcon(g: CanvasRenderingContext2D, kind: string, x: number, y: number, s: number) {
  const t = KIND_TILE[kind] ?? KIND_TILE.analysis;
  g.beginPath();
  g.roundRect(x, y, s, s, s * 0.24);
  g.fillStyle = t.fill;
  g.fill();
  g.fillStyle = t.glyph;
  g.strokeStyle = t.glyph;
  g.lineWidth = Math.max(2, s * 0.075);
  g.lineCap = "round";
  g.lineJoin = "round";
  const u = s / 10;
  if (kind === "analysis") {
    const bars = [0.42, 0.7, 0.55];
    bars.forEach((hgt, i) => g.fillRect(x + u * (2.1 + i * 2.2), y + u * (8 - 5.8 * hgt), u * 1.5, u * 5.8 * hgt));
    g.fillRect(x + u * 1.6, y + u * 8, u * 6.8, Math.max(1.5, u * 0.45));
  } else if (kind === "consulting") {
    for (const r of [3.3, 1.9]) {
      g.beginPath();
      g.arc(x + s / 2, y + s / 2, u * r, 0, Math.PI * 2);
      g.stroke();
    }
    g.beginPath();
    g.arc(x + s / 2, y + s / 2, u * 0.6, 0, Math.PI * 2);
    g.fill();
  } else if (kind === "research") {
    g.beginPath();
    g.moveTo(x + u * 2.6, y + u * 1.8);
    g.lineTo(x + u * 5.9, y + u * 1.8);
    g.lineTo(x + u * 7.4, y + u * 3.3);
    g.lineTo(x + u * 7.4, y + u * 8.2);
    g.lineTo(x + u * 2.6, y + u * 8.2);
    g.closePath();
    g.stroke();
    for (const ly of [4.4, 5.6, 6.8]) {
      g.beginPath();
      g.moveTo(x + u * 3.7, y + u * ly);
      g.lineTo(x + u * 6.3, y + u * ly);
      g.stroke();
    }
  } else {
    g.beginPath();
    g.roundRect(x + u * 1.8, y + u * 2.2, u * 6.4, u * 5.6, u * 0.8);
    g.stroke();
    g.beginPath();
    g.moveTo(x + u * 1.8, y + u * 3.9);
    g.lineTo(x + u * 8.2, y + u * 3.9);
    g.stroke();
    for (const dx of [2.9, 3.9]) {
      g.beginPath();
      g.arc(x + u * dx, y + u * 3.05, u * 0.32, 0, Math.PI * 2);
      g.fill();
    }
  }
}

/** The largest size from `start` down to `min` that fits; past that, cut with "...". */
function fitSized(g: CanvasRenderingContext2D, text: string, weight: number, family: string, start: number, min: number, max: number) {
  let px = start;
  g.font = `${weight} ${px}px ${family}`;
  while (px > min && g.measureText(text).width > max) g.font = `${weight} ${--px}px ${family}`;
  if (g.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 4 && g.measureText(`${t}...`).width > max) t = t.slice(0, -1);
  return `${t.trimEnd()}...`;
}

/** The laptop's screen: his projects in two columns, each with its kind's icon, in the site's own style. */
export function paintScreen(g: CanvasRenderingContext2D, fonts: DeskFonts, s: ScreenState) {
  const { w, h } = SCREEN;
  const k = g.canvas.width / w;
  g.setTransform(k, 0, 0, k, 0, 0);
  const bg = s.dark ? "#141517" : "#ebe9e2";
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  // A faint desk grid behind the window.
  g.strokeStyle = s.dark ? "rgba(255,255,255,0.035)" : "rgba(19,19,19,0.05)";
  g.lineWidth = 1;
  for (let x = 0; x < w; x += 32) {
    g.beginPath();
    g.moveTo(x + 0.5, 0);
    g.lineTo(x + 0.5, h);
    g.stroke();
  }
  for (let y = 0; y < h; y += 32) {
    g.beginPath();
    g.moveTo(0, y + 0.5);
    g.lineTo(w, y + 0.5);
    g.stroke();
  }

  // Heading.
  g.fillStyle = ink(s.dark);
  g.textBaseline = "alphabetic";
  g.font = `900 56px ${fonts.display}`;
  g.fillText("Projects", PAD_X, 92);
  g.font = `500 19px ${fonts.mono}`;
  g.fillStyle = muted(s.dark);
  const used = s.skill ? ROWS.filter((r) => usesSkill(r.entry.id, s.skill!)).length : ROWS.length;
  const note = s.skill ? `${s.skill}: ${used} ${used === 1 ? "project" : "projects"}` : "F1 to F12 filter by skill";
  const nw = g.measureText(note).width;
  if (s.skill) {
    g.fillStyle = "#ffd21f";
    g.fillRect(w - PAD_X - nw - 16, 66, nw + 32, 36);
    g.fillStyle = "#131313";
  }
  g.fillText(note, w - PAD_X - nw, 90);

  // Projects, in two columns.
  ROWS.forEach((r: ScreenRow, i) => {
    const c = Math.floor(i / PER_COL);
    const x = colX(c);
    const y = LIST_Y + (i % PER_COL) * ROW_H;
    const on = !s.skill || usesSkill(r.entry.id, s.skill);
    const sel = i === s.selected;
    g.globalAlpha = on ? 1 : 0.28;
    if (i === s.hover || sel) {
      g.beginPath();
      g.roundRect(x - 10, y + 3, COL_W + 20, ROW_H - 6, 12);
      g.fillStyle = sel ? "#ffd21f" : s.dark ? "rgba(255,210,31,0.16)" : "rgba(255,210,31,0.32)";
      g.fill();
    }
    const iy = y + (ROW_H - ICON) / 2;
    kindIcon(g, r.entry.kind, x, iy, ICON);
    const tx = x + ICON + 16;
    // The stat on the right (only a real number: the icon already says what kind it is), the name and kicker to its left.
    const stat = r.entry.stat ? r.print.value : "";
    g.font = `850 22px ${fonts.display}`;
    const sw = stat ? g.measureText(stat).width : 0;
    g.fillStyle = sel ? "#131313" : ink(s.dark);
    if (stat) g.fillText(stat, x + COL_W - sw, y + ROW_H * 0.5 + 8);
    const room = COL_W - (tx - x) - (stat ? sw + 18 : 0);
    const name = fitSized(g, r.print.title, 760, fonts.display, 23, 18, room);
    g.fillText(name, tx, y + ROW_H * 0.5 - 2);
    g.fillStyle = sel ? "#131313" : muted(s.dark);
    const kicker = fitSized(g, r.print.kicker, 500, fonts.mono, 14, 12, room);
    g.fillText(kicker, tx, y + ROW_H * 0.5 + 19);
    g.globalAlpha = 1;
    g.fillStyle = s.dark ? "rgba(255,255,255,0.07)" : "rgba(19,19,19,0.09)";
    g.fillRect(x - 10, y + ROW_H - 1, COL_W + 20, 1);
  });

  // Footer.
  g.font = `500 17px ${fonts.mono}`;
  g.fillStyle = muted(s.dark);
  g.fillText("Click a project to open it. Arrow keys move, Enter opens.", PAD_X, h - 20);
  g.setTransform(1, 0, 0, 1, 0, 0);
}

/* ---------------------------------------------------------------- the keycaps */

type Key = { code: string; label: string; x: number; w: number; h?: number; dy?: number };
type Row = { y: number; h: number; keys: Key[] };
const ROWS_KB = keyboard.rows as Row[];
const PITCH = keyboard.pitch;
/** The keyboard block's size in key units (keyboard.json carries it; older layouts did not). */
const KB_W: number = (keyboard as { width?: number }).width ?? 14.5;
const KB_D: number = (keyboard as { depth?: number }).depth ?? 6.32;

/** Canvas size for the keyboard's legends (its aspect matches the keyboard). */
export const KEYS = { w: 2048, h: Math.round((2048 * KB_D) / KB_W) } as const;

/** Every key's rectangle on the legend canvas, by code. */
export const KEY_RECTS: ReadonlyMap<string, { x: number; y: number; w: number; h: number }> = new Map(
  ROWS_KB.flatMap((row) =>
    row.keys.map((k) => {
      const kh = k.h ?? row.h;
      const px = KEYS.w / KB_W;
      const gap = (keyboard.gap / PITCH) * px;
      return [k.code, { x: k.x * px + gap / 2, y: (row.y + (k.dy ?? 0)) * px + gap / 2, w: k.w * px - gap, h: kh * px - gap }] as const;
    }),
  ),
);

const FKEY_SKILL = new Map(FKEYS.map((f) => [f.code, f.skill]));

/**
 * Legends for every keycap, on one canvas laid out like the keyboard (the keycaps' tops share a planar UV). The
 * function keys carry his twelve data skills; the active one is yellow. By night the legends are the backlight.
 */
export function paintKeys(g: CanvasRenderingContext2D, fonts: DeskFonts, active: string | null, glow: boolean) {
  // Laid out in KEYS units, scaled to whatever the canvas is (phones get a smaller one).
  const sc = g.canvas.width / KEYS.w;
  g.setTransform(sc, 0, 0, sc, 0, 0);
  g.clearRect(0, 0, KEYS.w, KEYS.h);
  g.fillStyle = glow ? "#000000" : "#f4f4f1";
  g.fillRect(0, 0, KEYS.w, KEYS.h);
  const legend = glow ? "#cfe4ff" : "#4a4f57";
  for (const row of ROWS_KB) {
    for (const k of row.keys) {
      const r = KEY_RECTS.get(k.code)!;
      const skill = FKEY_SKILL.get(k.code);
      if (skill) {
        const on = active === skill;
        const unused = SKILL_USE[skill] === 0;
        if (on) {
          g.fillStyle = "#ffd21f";
          g.fillRect(r.x, r.y, r.w, r.h);
        }
        g.fillStyle = on ? "#131313" : legend;
        g.globalAlpha = unused && !on ? 0.45 : 1;
        g.font = `500 ${Math.round(r.h * 0.2)}px ${fonts.mono}`;
        g.textBaseline = "top";
        g.fillText(k.code, r.x + r.w * 0.1, r.y + r.h * 0.12);
        g.font = `700 ${Math.round(r.h * 0.27)}px ${fonts.display}`;
        g.textBaseline = "alphabetic";
        const words = skill.split(" ");
        const lines = g.measureText(skill).width > r.w * 0.86 && words.length > 1 ? [words.slice(0, -1).join(" "), words.at(-1)!] : [skill];
        let size = Math.round(r.h * 0.27);
        for (const ln of lines) while (size > 8 && g.measureText(ln).width > r.w * 0.86) g.font = `700 ${--size}px ${fonts.display}`;
        lines.forEach((ln, i) => g.fillText(ln, r.x + r.w * 0.1, r.y + r.h * (lines.length === 1 ? 0.82 : 0.62 + i * 0.28)));
        g.globalAlpha = 1;
        continue;
      }
      if (!k.label) continue;
      g.fillStyle = legend;
      const word = k.label.length > 1;
      g.font = word ? `600 ${Math.round(r.h * 0.2)}px ${fonts.display}` : `600 ${Math.round(r.h * 0.34)}px ${fonts.display}`;
      g.textBaseline = word ? "alphabetic" : "top";
      if (word) g.fillText(k.label, r.x + r.w * 0.1, r.y + r.h * 0.82);
      else g.fillText(k.label, r.x + r.w * 0.14, r.y + r.h * 0.14);
    }
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
