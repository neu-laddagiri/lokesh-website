import { CS1200 } from "@/lib/v5/cs1200";
import { PLATE, SLIP } from "./layout";

export type Fonts = { display: string; mono: string };

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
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

/** Lines of `text` no wider than `max` (canvas px) in the context's current font. */
function wrap(g: CanvasRenderingContext2D, text: string, max: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > max) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** A slip's print size in pixels at `ppc` pixels per centimetre. */
export const slipSize = (ppc: number) => [Math.round(SLIP.w * ppc), Math.round(SLIP.d * ppc)] as const;
/** The plate's print size in pixels at `ppc` pixels per centimetre. */
export const plateSize = (ppc: number) => [Math.round((PLATE.x1 - PLATE.x0) * ppc), Math.round((PLATE.z1 - PLATE.z0) * ppc)] as const;

/** A blank print of the given size: the texture's storage is made at its final size, and painted into later. */
export function blankPrint([w, h]: readonly [number, number], color: string) {
  const c = canvas(w, h);
  const g = c.getContext("2d")!;
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  return c;
}

/**
 * A commitment's slip, painted into its print: plain paper, the name set in two lines at most, below the pin. The top
 * of the canvas is the slip's far edge (where the pin goes in).
 */
export function paintSlip(c: HTMLCanvasElement, text: string, f: Fonts, ppc: number) {
  const W = c.width;
  const H = c.height;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f7f5ef";
  g.fillRect(0, 0, W, H);
  // A faint rule under the pin, as on an index slip.
  g.strokeStyle = "rgba(180, 60, 50, 0.28)";
  g.lineWidth = Math.max(1, ppc * 0.025);
  g.beginPath();
  g.moveTo(ppc * 0.3, H * 0.4);
  g.lineTo(W - ppc * 0.3, H * 0.4);
  g.stroke();
  g.fillStyle = "#1b1b1b";
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  const size = ppc * 0.4;
  g.font = `650 ${size}px ${f.display}`;
  const lines = wrap(g, text, W - ppc * 0.6).slice(0, 2);
  const lead = size * 1.18;
  const top = H * 0.4 + (H * 0.6 - lead * lines.length) / 2 + size * 0.9;
  lines.forEach((l, i) => g.fillText(l, W / 2, top + i * lead));
}

/** The title plate, painted into its print: graphite with the course etched in a pale grey, brushed along its length. */
export function paintPlate(c: HTMLCanvasElement, f: Fonts, ppc: number) {
  const W = c.width;
  const H = c.height;
  const g = c.getContext("2d")!;
  g.fillStyle = "#4b5361";
  g.fillRect(0, 0, W, H);
  const r = rand(1200);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(255, 255, 255, ${(0.012 + r() * 0.03).toFixed(3)})`;
    g.fillRect(0, r() * H, W, Math.max(1, r() * ppc * 0.03));
  }
  const ink = "rgba(226, 230, 235, 0.92)";
  g.fillStyle = ink;
  g.textBaseline = "alphabetic";
  g.textAlign = "left";
  const pad = ppc * 0.9;
  g.font = `800 ${ppc * 1.55}px ${f.display}`;
  g.fillText(CS1200.code, pad, H * 0.5 + ppc * 0.55);
  const codeW = g.measureText(CS1200.code).width;
  const x = pad + codeW + ppc * 0.7;
  g.fillRect(x, H * 0.24, Math.max(1, ppc * 0.03), H * 0.52);
  g.font = `600 ${ppc * 0.46}px ${f.mono}`;
  g.fillText(CS1200.title.toUpperCase(), x + ppc * 0.55, H * 0.5 - ppc * 0.12);
  g.fillText(CS1200.term.toUpperCase(), x + ppc * 0.55, H * 0.5 + ppc * 0.6);
}

/** A faint birch grain that repeats both ways: soft streaks along the canvas's width (u). */
export function paintGrain() {
  const W = 512;
  const H = 512;
  const c = canvas(W, H);
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, W, H);
  const r = rand(2025);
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

/** Cork: warm brown with dark and light granules; repeats both ways. */
export function paintCork() {
  const W = 256;
  const H = 256;
  const c = canvas(W, H);
  const g = c.getContext("2d")!;
  g.fillStyle = "#b98d5c";
  g.fillRect(0, 0, W, H);
  const r = rand(7);
  for (let i = 0; i < 2600; i++) {
    const x = r() * W;
    const y = r() * H;
    const s = 0.6 + r() * 2.4;
    const dark = r() < 0.55;
    g.fillStyle = dark ? `rgba(92, 58, 28, ${(0.12 + r() * 0.3).toFixed(3)})` : `rgba(236, 200, 150, ${(0.1 + r() * 0.25).toFixed(3)})`;
    const h = s * (0.6 + r() * 0.8);
    for (const [ox, oy] of [[0, 0], [-W, 0], [W, 0], [0, -H], [0, H]]) g.fillRect(x + ox, y + oy, s, h);
  }
  return c;
}
