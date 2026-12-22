import type { DeskFonts } from "@/components/v4/desk/paint";
import keyboard from "./keyboard.json";
import { FKEYS, ROWS, SKILL_USE, usesSkill, type ScreenRow } from "./laptop-data";

/* ---------------------------------------------------------------- the screen */

export const SCREEN = { w: 1280, h: 800 } as const;
const PAD_X = 64;
const LIST_Y = 150;
const FOOTER = 64;
/** Rows share the height between the heading and the footer: 54 px for ten projects, less for more. */
const ROW_H = Math.min(54, Math.floor((SCREEN.h - LIST_Y - FOOTER) / ROWS.length));
/** Type scales with the row (the sizes were set for 54 px rows). */
const ROW_K = ROW_H / 54;

export type ScreenState = {
  hover: number;
  selected: number;
  skill: string | null;
  dark: boolean;
};

/** Each row's centre, as v (up the screen, 0 to 1). */
export const ROW_V: readonly number[] = ROWS.map((_, i) => 1 - (LIST_Y + (i + 0.5) * ROW_H) / SCREEN.h);

/** Which project row is under a point of the screen (u right, v up, both 0 to 1), or -1. */
export function rowAt(u: number, v: number): number {
  const x = u * SCREEN.w;
  const y = (1 - v) * SCREEN.h;
  if (x < PAD_X - 16 || x > SCREEN.w - PAD_X + 16) return -1;
  const i = Math.floor((y - LIST_Y) / ROW_H);
  return i >= 0 && i < ROWS.length ? i : -1;
}

const ink = (dark: boolean) => (dark ? "#efece5" : "#131313");
const muted = (dark: boolean) => (dark ? "#a3a19b" : "#55534d");

function fit(g: CanvasRenderingContext2D, text: string, max: number) {
  if (g.measureText(text).width <= max) return text;
  let s = text;
  while (s.length > 4 && g.measureText(`${s}...`).width > max) s = s.slice(0, -1);
  return `${s.trimEnd()}...`;
}

/** The laptop's screen: his projects, as a window in the site's own style. */
export function paintScreen(g: CanvasRenderingContext2D, fonts: DeskFonts, s: ScreenState) {
  const { w, h } = SCREEN;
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
  g.font = `900 60px ${fonts.display}`;
  g.fillText("Projects", PAD_X, 100);
  g.font = `500 19px ${fonts.mono}`;
  g.fillStyle = muted(s.dark);
  const used = s.skill ? ROWS.filter((r) => usesSkill(r.entry.id, s.skill!)).length : ROWS.length;
  const note = s.skill ? `${s.skill}: ${used} of ${ROWS.length} projects` : `${ROWS.length} projects. F1 to F12 filter by skill`;
  const nw = g.measureText(note).width;
  if (s.skill) {
    g.fillStyle = "#ffd21f";
    g.fillRect(w - PAD_X - nw - 16, 74, nw + 32, 36);
    g.fillStyle = "#131313";
  }
  g.fillText(note, w - PAD_X - nw, 98);

  // Rows.
  ROWS.forEach((r: ScreenRow, i) => {
    const y = LIST_Y + i * ROW_H;
    const on = !s.skill || usesSkill(r.entry.id, s.skill);
    g.globalAlpha = on ? 1 : 0.28;
    if (i === s.hover || i === s.selected) {
      g.fillStyle = i === s.selected ? "#ffd21f" : s.dark ? "rgba(255,210,31,0.16)" : "rgba(255,210,31,0.3)";
      g.fillRect(PAD_X - 16, y + 2, w - 2 * PAD_X + 32, ROW_H - 4);
    }
    const sel = i === s.selected;
    const base = y + ROW_H * 0.66;
    g.fillStyle = sel ? "#131313" : muted(s.dark);
    g.font = `500 ${Math.max(11, Math.round(15 * ROW_K))}px ${fonts.mono}`;
    g.fillText(fit(g, r.print.kicker, 300), PAD_X, base - 1);
    g.fillStyle = sel ? "#131313" : ink(s.dark);
    g.font = `750 ${Math.max(15, Math.round(25 * ROW_K))}px ${fonts.display}`;
    g.fillText(fit(g, r.print.title, 640), PAD_X + 330, base);
    g.font = `850 ${Math.max(15, Math.round(25 * ROW_K))}px ${fonts.display}`;
    const stat = r.print.value ? `${r.print.value}` : "";
    const sw = g.measureText(stat).width;
    g.fillText(stat, w - PAD_X - sw, base);
    g.globalAlpha = 1;
    g.fillStyle = s.dark ? "rgba(255,255,255,0.07)" : "rgba(19,19,19,0.09)";
    g.fillRect(PAD_X - 16, y + ROW_H - 1, w - 2 * PAD_X + 32, 1);
  });

  // Footer.
  g.font = `500 17px ${fonts.mono}`;
  g.fillStyle = muted(s.dark);
  g.fillText("Click a project to open it. Arrow keys move, Enter opens.", PAD_X, h - 26);
}

/* ---------------------------------------------------------------- the keycaps */

type Key = { code: string; label: string; x: number; w: number; h?: number; dy?: number };
type Row = { y: number; h: number; keys: Key[] };
const ROWS_KB = keyboard.rows as Row[];
const PITCH = keyboard.pitch;
const KB_W = 14.5;
const KB_D = 6.32;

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
}
