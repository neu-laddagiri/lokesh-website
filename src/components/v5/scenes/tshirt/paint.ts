import { TSHIRT, price } from "@/lib/v5/tshirt";
import { BOARD, PRICE_MAX, RULE, X0, YM, demandY, moneyY, px } from "./layout";
import { pen } from "@/components/v4/desk/kit/pen";

/*
 * Canvas painters for the model's printed surfaces. Every canvas is laid out as seen from the front: its top row is the
 * part's top (the board) or its back edge (the rule, the tag's hole end), as the GLB's UVs read with flipY = false.
 * Nothing here draws a number the data does not give.
 */

export type Fonts = { display: string; mono: string };

function make(wcm: number, hcm: number, ppc: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(wcm * ppc);
  c.height = Math.round(hcm * ppc);
  const g = pen(c);
  g.scale(c.width / wcm, c.height / hcm);
  return [c, g] as const;
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Faint paper grain: short light and dark flecks. */
function grain(g: CanvasRenderingContext2D, w: number, h: number, n: number, seed: number, alpha: number) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(120,110,90,${alpha * r()})` : `rgba(255,255,255,${alpha * r()})`;
    g.fillRect(r() * w, r() * h, 0.02 + r() * 0.08, 0.02 + r() * 0.03);
  }
}

const SHIRT_TICKS = [250, 500, 750];
const DOLLAR_TICKS = [2500, 5000, 7500, 10000];

/** The foamboard's face: both halves' grids and axes, a key, and the title block. `ppc`: pixels per centimetre. */
export function paintBoard(f: Fonts, ppc: number) {
  const w = BOARD.x1 - BOARD.x0;
  const h = BOARD.y1 - BOARD.y0;
  const [c, g] = make(w, h, ppc);
  // Board space to canvas space: x from the board's left edge, y down from its top.
  const cx = (x: number) => x - BOARD.x0;
  const cy = (y: number) => BOARD.y1 - y;
  g.fillStyle = "#f4f2ec";
  g.fillRect(0, 0, w, h);
  grain(g, w, h, 2600, 11, 0.05);

  const ink = "#2a2a2c";
  const faint = "rgba(42,42,44,0.13)";
  const soft = "rgba(42,42,44,0.55)";
  const x0 = cx(px(0));
  const x1 = cx(px(PRICE_MAX));

  // Price lines every $5, through both halves.
  g.strokeStyle = faint;
  g.lineWidth = 0.035;
  for (let p = 5; p <= PRICE_MAX; p += 5) {
    const x = cx(px(p));
    g.beginPath();
    g.moveTo(x, cy(demandY(1000)));
    g.lineTo(x, cy(demandY(0)));
    g.moveTo(x, cy(moneyY(11000)));
    g.lineTo(x, cy(moneyY(0)));
    g.stroke();
  }

  // Demand: shirts, as on the deck's chart.
  g.textAlign = "right";
  g.textBaseline = "middle";
  g.font = `500 0.62px ${f.mono}`;
  for (const s of SHIRT_TICKS) {
    const y = cy(demandY(s));
    g.strokeStyle = faint;
    g.beginPath();
    g.moveTo(x0, y);
    g.lineTo(x1, y);
    g.stroke();
    g.fillStyle = soft;
    // Clear of the strips' tabs (they stand 3.6 cm in front of the board, so they cover more of it off-axis).
    g.fillText(String(s), x0 - 2.2, y);
  }
  // Money: dollars.
  for (const d of DOLLAR_TICKS) {
    const y = cy(moneyY(d));
    g.strokeStyle = faint;
    g.beginPath();
    g.moveTo(x0, y);
    g.lineTo(x1, y);
    g.stroke();
    g.fillStyle = soft;
    g.fillText(`$${d.toLocaleString("en-US")}`, x0 - 0.6, y);
  }
  g.fillText("$0", x0 - 1.15, cy(YM));

  // Axis titles, up the left edge.
  const title = (text: string, yMid: number) => {
    g.save();
    g.translate(0.95, cy(yMid));
    g.rotate(-Math.PI / 2);
    g.textAlign = "center";
    g.fillStyle = ink;
    g.font = `650 0.58px ${f.display}`;
    g.fillText(text, 0, 0);
    g.restore();
  };
  title("Demand, shirts", demandY(470));
  title("Revenue and profit", moneyY(5600));

  // The key, in the clear space above the short strips.
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  g.fillStyle = soft;
  g.font = `500 0.6px ${f.display}`;
  const kx = cx(px(24.5));
  g.fillText("One strip per answer, cut to the", kx, cy(17.6));
  g.fillText("most that person would pay.", kx, cy(16.75));
  g.fillText("Stacked longest first, its outline", kx, cy(15.55));
  g.fillText("is demand at every price.", kx, cy(14.7));

  // The title block, top right, where both curves are low.
  const tx = cx(px(24.5));
  g.fillStyle = soft;
  g.font = `600 0.5px ${f.mono}`;
  g.fillText(`${TSHIRT.code}  ·  ${TSHIRT.term.toUpperCase()}`, tx, cy(42.7));
  g.fillStyle = ink;
  g.font = `800 0.98px ${f.display}`;
  g.fillText("Pricing a t-shirt", tx, cy(41.3));
  g.fillText("with calculus", tx, cy(40.15));
  g.fillStyle = soft;
  g.font = `500 0.56px ${f.display}`;
  g.fillText(`Prices from the team's model of a`, tx, cy(38.9));
  g.fillText(`${TSHIRT.poll}-person poll, not from sales.`, tx, cy(38.15));
  return c;
}

/** The price rule's top: a dollar a centimetre, $0 to $40, numbers every $5; satin stainless with black fill. */
export function paintRule(f: Fonts, ppc: number) {
  const w = RULE.x1 - RULE.x0;
  const h = RULE.z1 - RULE.z0;
  const [c, g] = make(w, h, ppc);
  const lin = g.createLinearGradient(0, 0, 0, h);
  lin.addColorStop(0, "#d3d7da");
  lin.addColorStop(0.5, "#c7cbce");
  lin.addColorStop(1, "#d0d4d7");
  g.fillStyle = lin;
  g.fillRect(0, 0, w, h);
  // Brushed grain along the rule.
  const r = rng(7);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? "255,255,255" : "70,74,78"},${0.05 + r() * 0.06})`;
    g.fillRect(r() * w, r() * h, 0.6 + r() * 3, 0.006 + r() * 0.01);
  }
  const ox = X0 - RULE.x0;
  g.strokeStyle = "#1c1d1f";
  g.fillStyle = "#1c1d1f";
  for (let p = 0; p <= PRICE_MAX; p += 0.5) {
    const x = ox + p;
    const whole = Number.isInteger(p);
    const len = p % 10 === 0 ? 0.95 : p % 5 === 0 ? 0.72 : whole ? 0.46 : 0.26;
    g.lineWidth = p % 5 === 0 ? 0.05 : 0.032;
    g.beginPath();
    g.moveTo(x, 0.04);
    g.lineTo(x, 0.04 + len);
    g.stroke();
  }
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.font = `600 0.56px ${f.mono}`;
  for (let p = 0; p <= PRICE_MAX; p += 5) g.fillText(`$${p}`, ox + p, 1.72);
  g.textAlign = "right";
  g.font = `500 0.34px ${f.mono}`;
  g.fillText("PRICE PER SHIRT", w - 0.35, h - 0.3);
  g.textAlign = "left";
  g.fillText("A DOLLAR A CENTIMETRE", 0.35, h - 0.3);
  return c;
}

/** The hang tag's face: the shirt's name, and a blank price line for the sticker. */
export function paintTag(f: Fonts, ppc: number) {
  const w = 4.4;
  const h = 7.2;
  const [c, g] = make(w, h, ppc);
  g.fillStyle = "#f3efe5";
  g.fillRect(0, 0, w, h);
  grain(g, w, h, 500, 3, 0.07);
  const ink = "#1b1b1c";
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.fillStyle = ink;
  g.font = `700 0.36px ${f.display}`;
  g.fillText("NORTHEASTERN", w / 2, 1.95);
  g.font = `850 0.64px ${f.display}`;
  g.fillText("HOCKEY", w / 2, 2.6);
  g.font = `600 0.3px ${f.mono}`;
  g.fillText("T-SHIRT", w / 2, 3.02);
  g.fillStyle = "#c81d17";
  g.fillRect(0.55, 3.28, w - 1.1, 0.045);
  g.fillStyle = "rgba(27,27,28,0.7)";
  g.font = `600 0.26px ${f.mono}`;
  g.fillText("PRICE", w / 2, 3.95);
  g.strokeStyle = "rgba(27,27,28,0.55)";
  g.lineWidth = 0.03;
  g.setLineDash([0.12, 0.08]);
  g.beginPath();
  g.moveTo(0.8, 5.75);
  g.lineTo(w - 0.8, 5.75);
  g.stroke();
  g.setLineDash([]);
  g.font = `600 0.5px ${f.display}`;
  g.textAlign = "left";
  g.fillStyle = ink;
  g.fillText("$", 0.72, 5.6);
  g.textAlign = "center";
  g.fillStyle = "rgba(27,27,28,0.6)";
  g.font = `500 0.22px ${f.mono}`;
  g.fillText(`${TSHIRT.code}  ·  ${TSHIRT.term.toUpperCase()}`, w / 2, 6.75);
  return c;
}

/** The price sticker: the recommended price, in black on yellow. */
export function paintSticker(f: Fonts, ppc: number) {
  const w = 3.3;
  const h = 1.75;
  const [c, g] = make(w, h, ppc);
  g.fillStyle = "#ffd21f";
  g.fillRect(0, 0, w, h);
  grain(g, w, h, 160, 5, 0.06);
  g.fillStyle = "#131313";
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.font = `850 1.05px ${f.display}`;
  g.fillText(price(TSHIRT.finalPrice), w / 2, 1.33);
  return c;
}
