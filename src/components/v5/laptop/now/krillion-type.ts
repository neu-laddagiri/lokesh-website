import { KR } from "./krillion-colors";

type Pen = CanvasRenderingContext2D;

/** Krillion spaces its capitals by .14 of their size, its wordmark hardly at all. */
const CAPS = 0.14;
const TIGHT = 0.05;

/** Krillion's pixel letters, set one at a time so they can be spaced. */
export function typist(g: Pen, font: string) {
  const width = (s: string, size: number, track = CAPS) => {
    g.font = `${size}px ${font}`;
    let w = -size * track;
    for (const ch of s) w += g.measureText(ch).width + size * track;
    return w;
  };
  /** Writes from x; returns where the last letter ends. */
  const write = (s: string, x: number, y: number, size: number, color: string, track = CAPS) => {
    g.font = `${size}px ${font}`;
    g.fillStyle = color;
    let at = x;
    for (const ch of s) {
      g.fillText(ch, at, y);
      at += g.measureText(ch).width + size * track;
    }
    return at - size * track;
  };
  const right = (s: string, end: number, y: number, size: number, color: string, track = CAPS) => write(s, end - width(s, size, track), y, size, color, track);
  const middle = (s: string, x: number, y: number, size: number, color: string, track = CAPS) => write(s, x - width(s, size, track) / 2, y, size, color, track);
  return { width, write, right, middle };
}
export type Typist = ReturnType<typeof typist>;

/** The wordmark from x, its pink and cyan copies slipped to either side. */
export function wordmark(t: Typist, x: number, y: number, size: number, slip: number) {
  t.write("KRILLION", x - slip, y + slip, size, KR.pink, TIGHT);
  t.write("KRILLION", x + slip, y - slip, size, KR.cyan, TIGHT);
  t.write("KRILLION", x, y, size, KR.foam, TIGHT);
}

/** The same with its middle at x. */
export const wordmarkAt = (t: Typist, x: number, y: number, size: number, slip: number) => wordmark(t, x - t.width("KRILLION", size, TIGHT) / 2, y, size, slip);
