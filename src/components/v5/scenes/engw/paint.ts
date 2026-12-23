import { grain } from "@/components/v4/desk/kit/grain";
import { pen } from "@/components/v4/desk/kit/pen";
import { FLAG } from "./layout";

/* Prints for the city model: the flags' faces and the birch base's veneer and cut edge. Canvases only. */

type Fonts = { display: string; mono: string };

const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

/** A flag's face: yellow card, the slide's number large, "Slide" small above it. Drawn at `ppc` pixels per cm. */
export function paintFlag(slide: number, f: Fonts, ppc: number) {
  const w = FLAG.w;
  const h = FLAG.h;
  const c = canvas(Math.round(w * ppc), Math.round(h * ppc));
  const g = pen(c);
  g.scale(c.width / w, c.height / h);
  g.fillStyle = "#ffd21f";
  g.fillRect(0, 0, w, h);
  // A hairline just inside the cut edge, where the card's face meets its edge.
  g.strokeStyle = "rgba(120, 90, 0, 0.35)";
  g.lineWidth = 0.025;
  g.strokeRect(0.02, 0.02, w - 0.04, h - 0.04);
  g.fillStyle = "#151515";
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.font = `700 0.22px ${f.mono}`;
  g.fillText("SLIDE", w / 2, 0.38);
  g.font = `850 0.78px ${f.display}`;
  g.fillText(String(slide), w / 2, 1.08);
  return c;
}

/** Birch ply's cut edge: two plies per tile, each a pale band with a thin glue line, the cross-banded ply darker. */
export function paintPly() {
  const W = 8;
  const H = 64;
  const c = canvas(W, H);
  const g = pen(c);
  g.fillStyle = "#ebdcc0";
  g.fillRect(0, 0, W, H / 2);
  g.fillStyle = "#dcc8a3";
  g.fillRect(0, H / 2, W, H / 2);
  g.fillStyle = "#b39a72";
  g.fillRect(0, H / 2 - 2, W, 2);
  g.fillRect(0, H - 2, W, 2);
  return c;
}

/** A faint birch grain for the veneer: long soft streaks along U, repeating both ways. */
export function paintGrain() {
  const W = 512;
  const H = 512;
  const c = canvas(W, H);
  const g = pen(c);
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, W, H);
  let s = 1111;
  const r = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 200; i++) {
    const y = r() * H;
    const a = 0.025 + r() * 0.05;
    const lw = 1 + r() * 5;
    const amp = 2 + r() * 6;
    const ph = r() * Math.PI * 2;
    g.strokeStyle = `rgba(150, 112, 60, ${a.toFixed(3)})`;
    g.lineWidth = lw;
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
  grain(g, W, H, 6, 3);
  return c;
}
