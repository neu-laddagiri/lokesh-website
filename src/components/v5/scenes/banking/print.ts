import type { DeskFonts } from "@/components/v4/desk/paint";
import { grain } from "@/components/v4/desk/kit/grain";
import { fitText } from "@/components/v4/desk/kit/text-fit";

/*
 * What is printed on the archive: the drawer labels (bank names in plain type, no logos), the penalty card's tab, and
 * the birch: ply stripes for cut edges and a faint grain for the veneer. Canvases only; the scene makes textures.
 */

const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

/** A drawer's label card, 7.5 x 2.6 cm: the bank's name typed on cream card, with the card's faint rule. */
export function paintLabel(name: string, fonts: DeskFonts) {
  const W = 600;
  const H = 208;
  const c = canvas(W, H);
  const g = c.getContext("2d")!;
  g.fillStyle = "#f4efe2";
  g.fillRect(0, 0, W, H);
  grain(g, W, H, 10, 7);
  // The card's printed rule, under the name.
  g.fillStyle = "rgba(196, 92, 72, 0.5)";
  g.fillRect(34, H - 46, W - 68, 2);
  g.fillStyle = "#1d1c1a";
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  fitText(g, name, (px) => (g.font = `600 ${px}px ${fonts.mono}`), 74, W - 80);
  g.fillText(name, W / 2, H - 70);
  return c;
}

/** The penalty card's tab, 4 x 1.5 cm before the scene scales it: amount and date, in the data's own words. */
export function paintPenaltyTab(amount: string, date: string, fonts: DeskFonts) {
  const W = 512;
  const H = 192;
  const c = canvas(W, H);
  const g = c.getContext("2d")!;
  g.fillStyle = "#26272a";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#f4efe2";
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  const first = `${amount} penalty`;
  fitText(g, first, (px) => (g.font = `700 ${px}px ${fonts.display}`), 52, W - 56);
  g.fillText(first, W / 2, 86);
  g.fillStyle = "#ffd21f";
  fitText(g, date, (px) => (g.font = `600 ${px}px ${fonts.mono}`), 44, W - 56);
  g.fillText(date, W / 2, 148);
  return c;
}

/**
 * Birch ply's cut edge: two plies per tile (the UVs count one ply per unit), each a pale band with a thin glue line,
 * the cross-banded ply a shade darker.
 */
export function paintPly() {
  const W = 8;
  const H = 64;
  const c = canvas(W, H);
  const g = c.getContext("2d")!;
  g.fillStyle = "#e7d4ae";
  g.fillRect(0, 0, W, H / 2);
  g.fillStyle = "#d9c193";
  g.fillRect(0, H / 2, W, H / 2);
  g.fillStyle = "#a88a5c";
  g.fillRect(0, H / 2 - 2, W, 2);
  g.fillRect(0, H - 2, W, 2);
  return c;
}

/** A faint birch grain for the veneer faces: long soft streaks along U (the UVs run 20 cm per unit). */
export function paintGrain() {
  const W = 512;
  const H = 512;
  const c = canvas(W, H);
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, W, H);
  let s = 12345;
  const r = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 220; i++) {
    const y = r() * H;
    const a = 0.025 + r() * 0.05;
    const w = 1 + r() * 5;
    const amp = 2 + r() * 6;
    const ph = r() * Math.PI * 2;
    g.strokeStyle = `rgba(150, 112, 60, ${a.toFixed(3)})`;
    g.lineWidth = w;
    // Repeats without a join both ways: whole waves across the tile, and each streak drawn again a tile up and down.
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
