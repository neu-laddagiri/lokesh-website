import { grain } from "@/components/v4/desk/kit/grain";
import { pen } from "@/components/v4/desk/kit/pen";

/* The map table's birch: ply stripes for the base's cut edge and a faint grain for its veneer. Canvases only. */

const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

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
  let s = 1102;
  const r = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 200; i++) {
    const y = r() * H;
    const a = 0.025 + r() * 0.05;
    const w = 1 + r() * 5;
    const amp = 2 + r() * 6;
    const ph = r() * Math.PI * 2;
    g.strokeStyle = `rgba(150, 112, 60, ${a.toFixed(3)})`;
    g.lineWidth = w;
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
