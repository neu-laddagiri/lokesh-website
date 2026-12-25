import { MATCH, PRICES, SECTIONS, SIZING, millions, usd } from "@/lib/v5/spotifymatch";
import { DIVIDER, RECORD, SINGLE } from "./layout";
import { pen } from "@/components/v4/desk/kit/pen";

/*
 * Canvas painters for the model's printed surfaces. Every canvas is laid out as seen from the front: its top row is
 * the part's far edge (a record's label, the toggle plate) or its top (a divider), as the GLB's UVs read with
 * flipY = false. Nothing here draws a number the data does not give; no mark is anyone's logo, and there is no green.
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
    g.fillRect(r() * w, r() * h, 0.02 + r() * 0.06, 0.02 + r() * 0.03);
  }
}

/* ---------------------------------------------------------------- grooves */

/**
 * A record's grooved band as a roughness map: v runs from the inner groove (top row) to the outer (bottom row), the
 * same along every angle. Tracks are bands of fine, slightly uneven grooves; the gaps between them, the lead-in at the
 * rim and the run-out inside are smooth, so they catch the light as rings, as on a real record. `tracks` are relative
 * widths, outermost first.
 */
export function paintGrooves(tracks: readonly number[], seed: number) {
  const W = 8;
  const H = 512;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = pen(c);
  const smooth = 30;
  g.fillStyle = `rgb(${smooth},${smooth},${smooth})`;
  g.fillRect(0, 0, W, H);
  const r = rng(seed);
  const runOut = Math.round(H * 0.05);
  const leadIn = Math.round(H * 0.025);
  const gap = 5;
  const usable = H - runOut - leadIn - gap * (tracks.length - 1);
  const total = tracks.reduce((a, b) => a + b, 0);
  // From the rim (bottom row) inward.
  let y = H - leadIn;
  tracks.forEach((w, i) => {
    const h = Math.max(4, Math.round((usable * w) / total));
    for (let row = y - h; row < y; row++) {
      const v = Math.round(84 + (r() - 0.5) * 22);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(0, row, W, 1);
    }
    y -= h + (i < tracks.length - 1 ? gap : 0);
  });
  return c;
}

/** The talk: one track per section of the deck, the same length each (a slide each). */
export const TALK_TRACKS = SECTIONS.map(() => 1);
/** The two listeners' records: tracks of uneven lengths, as anyone's records have. Shapes only, no data. */
export const A_TRACKS = [1.3, 0.8, 1.1, 1.6, 0.7, 1.2, 0.9];
export const B_TRACKS = [0.9, 1.4, 1.0, 0.6, 1.5, 1.1];
export const SINGLE_TRACKS = [1];
/** The Blend: a dense run of short tracks, a song each from either side. */
export const BLEND_TRACKS = [0.7, 0.6, 0.8, 0.5, 0.7, 0.6, 0.9, 0.5, 0.6, 0.7, 0.8, 0.6];

/* ---------------------------------------------------------------- labels */

type LabelKind = "talk" | "a" | "b" | "single" | "blend" | "match";

const LABEL_INK = "#191919";

/** A record's centre label. `ppc`: pixels per centimetre. */
export function paintLabel(kind: LabelKind, f: Fonts, ppc: number) {
  const R = kind === "single" ? SINGLE.label : RECORD.label;
  const [c, g] = make(2 * R, 2 * R, ppc);
  g.translate(R, R);
  const paper = kind === "single" ? "#ffd21f" : kind === "talk" ? "#f3efe5" : "#f6f4ee";
  g.fillStyle = paper;
  g.fillRect(-R, -R, 2 * R, 2 * R);
  g.save();
  g.translate(-R, -R);
  grain(g, 2 * R, 2 * R, 900, kind.length * 7 + 3, 0.06);
  g.restore();
  // A printed ring near the label's edge, and one round the spindle hole.
  g.strokeStyle = "rgba(25,25,25,0.35)";
  g.lineWidth = 0.025;
  g.beginPath();
  g.arc(0, 0, R - 0.3, 0, Math.PI * 2);
  g.stroke();
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.fillStyle = LABEL_INK;
  if (kind === "talk") {
    g.font = `600 0.3px ${f.mono}`;
    g.fillStyle = "rgba(25,25,25,0.7)";
    g.fillText(`${MATCH.code}  ·  ${MATCH.term.toUpperCase()}`, 0, -3.3);
    g.fillStyle = LABEL_INK;
    g.font = `850 0.95px ${f.display}`;
    g.fillText(MATCH.title, 0, -1.95);
    g.font = `600 0.44px ${f.display}`;
    g.fillText("A class proposal", 0, -1.1);
    g.font = `500 0.205px ${f.mono}`;
    SECTIONS.forEach((s, i) => g.fillText(`${i + 1}  ${s}`, 0, 1.05 + i * 0.29));
    g.font = `600 0.22px ${f.mono}`;
    g.fillStyle = "rgba(25,25,25,0.7)";
    g.fillText(MATCH.author.toUpperCase(), 0, 4.35);
  } else if (kind === "a" || kind === "b") {
    g.font = `900 2.3px ${f.display}`;
    g.fillText(kind.toUpperCase(), 0, -0.85);
    g.font = `600 0.3px ${f.mono}`;
    g.fillText("LISTENING", 0, 1.65);
    g.fillText("HISTORY", 0, 2.05);
  } else if (kind === "single") {
    g.font = `850 0.62px ${f.display}`;
    g.fillText("SONG FIRST", 0, -2.75);
    g.font = `500 0.3px ${f.display}`;
    g.fillText("instead of an opening line", 0, 2.85);
  } else if (kind === "blend") {
    g.font = `900 1.15px ${f.display}`;
    g.fillText("BLEND", 0, -1.95);
    g.font = `600 0.4px ${f.display}`;
    g.fillText("A shared playlist", 0, -1.1);
    g.font = `500 0.32px ${f.display}`;
    g.fillText("It keeps changing as", 0, 1.4);
    g.fillText("both keep listening", 0, 1.85);
  } else {
    g.font = `850 0.9px ${f.display}`;
    g.fillText("MATCH", 0, -1.4);
  }
  return c;
}

/* ---------------------------------------------------------------- the crates' dividers */

/** A divider card's face: the tier on its tab, its price and what it includes, and what a sleeve stands for. */
export function paintDivider(tier: "premium" | "free", f: Fonts, ppc: number) {
  const w = DIVIDER.w;
  const h = DIVIDER.h + DIVIDER.tabH;
  const [c, g] = make(w, h, ppc);
  g.fillStyle = "#f6f4ee";
  g.fillRect(0, 0, w, h);
  grain(g, w, h, 2400, tier === "premium" ? 5 : 9, 0.06);
  const ink = "#1b1b1c";
  const soft = "rgba(27,27,28,0.62)";
  const premium = tier === "premium";
  // The tab.
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.fillStyle = ink;
  g.font = `850 1.45px ${f.display}`;
  g.fillText(premium ? "PREMIUM" : "FREE", 5.5, 2.75);
  // The face, above the crate's low front wall.
  g.textAlign = "left";
  g.font = `900 3.4px ${f.display}`;
  g.fillText(premium ? `${usd(PRICES.premium)}/mo` : `${usd(PRICES.free)}/mo`, 1.5, 8.4);
  g.font = `650 1.12px ${f.display}`;
  g.fillText(premium ? `Match included, ${PRICES.matchesPerDay} matches a day` : "No access to Match", 1.55, 10.6);
  g.fillStyle = soft;
  g.font = `600 0.95px ${f.mono}`;
  g.fillText(premium ? `${millions(SIZING.premium)} SUBSCRIBERS` : `${millions(SIZING.free)} USERS`, 1.55, 13.4);
  g.font = `500 0.82px ${f.mono}`;
  g.fillText("EACH SLEEVE HERE: 1%", 1.55, 14.8);
  g.font = `500 0.62px ${f.mono}`;
  g.fillText("FROM THE DECK’S OWN ESTIMATE", 1.55, 16.0);
  // A rule under the tab line, as printed dividers have.
  g.fillStyle = premium ? "#ffd21f" : "rgba(27,27,28,0.18)";
  g.fillRect(1.5, 4.4, w - 3, 0.18);
  return c;
}

/* ---------------------------------------------------------------- the toggle's plate */

/** Brushed steel, MATCH across the top, OFF behind the lever and ON in front of it. */
export function paintTogglePlate(f: Fonts, ppc: number) {
  const w = 3.6;
  const h = 4.8;
  const [c, g] = make(w, h, ppc);
  const lin = g.createLinearGradient(0, 0, w, 0);
  lin.addColorStop(0, "#cfd3d6");
  lin.addColorStop(0.5, "#c4c8cb");
  lin.addColorStop(1, "#d0d4d7");
  g.fillStyle = lin;
  g.fillRect(0, 0, w, h);
  const r = rng(13);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? "255,255,255" : "70,74,78"},${0.05 + r() * 0.06})`;
    g.fillRect(r() * w, r() * h, 0.4 + r() * 1.2, 0.006 + r() * 0.008);
  }
  g.fillStyle = "#1c1d1f";
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.font = `850 0.56px ${f.display}`;
  g.fillText("MATCH", w / 2, 0.85);
  g.font = `600 0.36px ${f.mono}`;
  g.fillText("OFF", w / 2, 1.65);
  g.fillText("ON", w / 2, 4.15);
  g.fillStyle = "#ffd21f";
  g.beginPath();
  g.arc(w / 2 + 0.62, 4.03, 0.11, 0, Math.PI * 2);
  g.fill();
  return c;
}
