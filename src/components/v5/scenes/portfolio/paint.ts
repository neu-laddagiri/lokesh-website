import { CARD } from "./layout";
import { pen } from "@/components/v4/desk/kit/pen";

type Fonts = { display: string; mono: string };

function card(ppc: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(CARD.w * ppc);
  c.height = Math.round(CARD.d * ppc);
  const g = pen(c);
  g.scale(ppc, ppc);
  g.fillStyle = "#fbfaf5";
  g.fillRect(0, 0, CARD.w, CARD.d);
  // Ruled like an index card: a red line under the heading, blue lines below.
  g.fillStyle = "rgba(200, 55, 45, 0.55)";
  g.fillRect(0, 1.75, CARD.w, 0.035);
  g.fillStyle = "rgba(70, 120, 200, 0.28)";
  for (let y = 2.55; y < CARD.d - 0.3; y += 0.8) g.fillRect(0, y, CARD.w, 0.025);
  return [c, g] as const;
}

/** A term's index card: the term and how many documents it published. */
export function paintTermCard(label: string, count: number, f: Fonts, ppc: number) {
  const [c, g] = card(ppc);
  g.fillStyle = "#161616";
  g.font = `700 0.56px ${f.mono}`;
  g.fillText(label.toUpperCase(), 0.6, 1.25);
  g.font = `850 2.4px ${f.display}`;
  g.fillText(String(count), 0.55, 5.3);
  // The context is scaled to centimetres, so widths come back in centimetres too.
  const wide = g.measureText(String(count)).width;
  g.font = `600 0.5px ${f.mono}`;
  g.fillText(count === 1 ? "DOCUMENT" : "DOCUMENTS", 0.55 + wide + 0.35, 5.25);
  return c;
}

/** The source-of-truth card: the three counts the whole site reads. */
export function paintSourceCard(counts: { docs: number; courses: number; terms: number }, f: Fonts, ppc: number) {
  const [c, g] = card(ppc);
  g.fillStyle = "#161616";
  g.font = `700 0.56px ${f.mono}`;
  g.fillText("SITE FACTS", 0.6, 1.25);
  const rows = [
    ["Documents published", counts.docs],
    ["Courses", counts.courses],
    ["Terms", counts.terms],
  ] as const;
  rows.forEach(([k, v], i) => {
    const y = 3.05 + i * 1.6;
    g.font = `500 0.62px ${f.display}`;
    g.fillStyle = "rgba(22,22,22,0.8)";
    g.fillText(k, 0.6, y);
    g.font = `800 0.95px ${f.display}`;
    g.fillStyle = "#161616";
    g.textAlign = "right";
    g.fillText(String(v), CARD.w - 0.6, y + 0.08);
    g.textAlign = "left";
  });
  return c;
}
