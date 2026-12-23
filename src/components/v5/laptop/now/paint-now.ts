import type { DeskFonts } from "@/components/v4/desk/paint";
import { KRILLION_TIERS } from "@/lib/now/krillion";
import { KRILLION_MAX, clock, n, progressNow, shortDate, type Now, type NowKrillion, type NowSpotify } from "./now-data";

/** Each round's tier as a shade of the sea, light near the surface to gold for one in a krillion. */
export const TIER_SHADE: Record<string, string> = {
  plankton: "#9fd8ff",
  tooclever: "#7fb6ea",
  schooler: "#4f97e0",
  rare: "#2f74d0",
  deepcut: "#f0a24a",
  krillion: "#ffd21f",
};
const TIER_POINTS = new Map(KRILLION_TIERS.map((t) => [t.id as string, t.points]));
/** A round's points: its tier's, or 0 for a miss. */
export const roundPoints = (r: string) => (r === "miss" ? 0 : (TIER_POINTS.get(r) ?? 0));

/*
 * The home page laptop's screen, split in two: on the left what I'm listening to on Spotify, on the right my
 * Krillion dive of the day. Painted in a 1280 x 800 layout scaled to the canvas. Spotify's own rules ask for its logo
 * beside anything from Spotify and a link back to it (the left half opens my profile).
 */

const W = 1280;
const H = 800;
/** The split: Spotify's half ends here, Krillion's starts at SPLIT + GAP. */
export const SPLIT = 0.545;
const PAD = 36;
const GAP = 22;

/**
 * The screen's layout in its 1280 x 800 units (y down), shared with the shader that draws what moves on it (the record,
 * the equaliser, Krillion's line and hook), so those never cost a repaint of the whole canvas.
 */
export const NOW_LAYOUT = (() => {
  const spotify = { x: PAD, y: PAD, w: W * SPLIT - PAD - GAP / 2, h: H - 2 * PAD };
  // The cover, untouched as Spotify asks, stands as the record's sleeve; the record is ours, and turns behind it.
  const sleeve = { x: spotify.x + 34, y: spotify.y + 92, s: 276 };
  const r = sleeve.s * 0.47;
  const kx = W * SPLIT + GAP / 2;
  const krillion = { x: kx, y: PAD, w: W - PAD - kx, h: H - 2 * PAD };
  return {
    size: { w: W, h: H },
    spotify,
    sleeve,
    /** The record: its radius, its centre's height, where it sits tucked in, and how far it slides out. */
    record: { r, cy: sleeve.y + sleeve.s / 2, tucked: sleeve.x + sleeve.s - r + 4, travel: r * 1.08 },
    krillion,
    /** The depth gauge: the surface to 7,000 m. */
    gauge: { x: krillion.x + krillion.w - 58, top: krillion.y + 150, bottom: krillion.y + krillion.h - 60 },
  } as const;
})();

/** Where a depth in metres sits on the gauge. */
export function gaugeY(depth: number) {
  const { top, bottom } = NOW_LAYOUT.gauge;
  return top + ((bottom - top) * Math.min(KRILLION_MAX.depth, Math.max(0, depth))) / KRILLION_MAX.depth;
}
const SPOTIFY_GREEN = "#1ed760";
/** Spotify's icon (Simple Icons, CC0), on a 24 x 24 grid. */
const SPOTIFY_PATH =
  "M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z";
let spotifyIcon: Path2D | null = null;
/** Made on first use: Path2D exists only in the browser. */
const icon = () => (spotifyIcon ??= new Path2D(SPOTIFY_PATH));

export type NowPaint = {
  now: Now | null;
  /** The album art, once it has loaded. */
  art: HTMLImageElement | null;
  /** Which half the pointer is over: -1 none, 0 Spotify, 1 Krillion. */
  hover: -1 | 0 | 1;
  /** While the dive plays: how many of Krillion's rounds have landed (left out: all of them). */
  reveal?: number;
};

function rounded(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/** Lines of text within a width, at most `max`, the last one cut with an ellipsis if it has to be. */
function lines(g: CanvasRenderingContext2D, text: string, maxW: number, max: number) {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width > maxW && line) {
      out.push(line);
      line = word;
      if (out.length === max) break;
    } else line = test;
  }
  if (out.length < max && line) out.push(line);
  else if (line && out.length === max) {
    let last = out[max - 1];
    while (last.length > 3 && g.measureText(`${last}…`).width > maxW) last = last.slice(0, -1);
    // One ellipsis, never stacked on the text's own full stop or comma ("feat." would read "feat....").
    out[max - 1] = `${last.replace(/[\s.,;:(\-]+$/, "")}…`;
  }
  return out;
}

function trackedWidth(g: CanvasRenderingContext2D, text: string, tracking: number) {
  let w = 0;
  for (const ch of text) w += g.measureText(ch).width + tracking;
  return w - tracking;
}

/** A pill button: tracked capitals and an arrow, with room between them. */
function pill(g: CanvasRenderingContext2D, f: DeskFonts, text: string, x: number, y: number, fill: string, ink: string) {
  g.font = `700 21px ${f.mono}`;
  const tw = trackedWidth(g, text, 2.2);
  const aw = g.measureText("\u2197").width;
  const w = 30 + tw + 16 + aw + 28;
  rounded(g, x, y, w, 56, 28);
  g.fillStyle = fill;
  g.fill();
  g.fillStyle = ink;
  tracked(g, text, x + 30, y + 36, 2.2);
  g.fillText("\u2197", x + 30 + tw + 16, y + 37);
}

function tracked(g: CanvasRenderingContext2D, text: string, x: number, y: number, tracking: number) {
  let cx = x;
  for (const ch of text) {
    g.fillText(ch, cx, y);
    cx += g.measureText(ch).width + tracking;
  }
  return cx;
}

/* ---------------------------------------------------------------- Spotify */

/** Paints the Spotify half; returns where the label ends, for the equaliser the shader draws beside it. */
function paintSpotify(g: CanvasRenderingContext2D, f: DeskFonts, s: NowSpotify | null, art: HTMLImageElement | null, hover: boolean) {
  const { x: x0, y: y0, w, h } = NOW_LAYOUT.spotify;
  rounded(g, x0, y0, w, h, 26);
  g.fillStyle = hover ? "#202020" : "#181818";
  g.fill();

  // The icon, then what the state is.
  const ix = x0 + 34;
  const iy = y0 + 32;
  g.save();
  g.translate(ix, iy);
  g.scale(46 / 24, 46 / 24);
  g.fillStyle = SPOTIFY_GREEN;
  g.fill(icon());
  g.restore();
  const label = !s ? "SPOTIFY" : s.status === "playing" ? "CURRENTLY PLAYING" : s.status === "paused" ? "PAUSED" : "LAST PLAYED";
  g.font = `600 21px ${f.mono}`;
  g.fillStyle = s?.status === "playing" ? SPOTIFY_GREEN : "#b3b3b3";
  const lx = tracked(g, label, ix + 64, iy + 31, 2.2);

  // The sleeve: the cover as Spotify sends it (square, corners rounded), or an empty one.
  const { x: ax, y: ay, s: as } = NOW_LAYOUT.sleeve;
  rounded(g, ax, ay, as, as, 8);
  if (s && art) {
    g.save();
    g.clip();
    g.drawImage(art, ax, ay, as, as);
    g.restore();
  } else {
    g.fillStyle = "#262626";
    g.fill();
  }

  // The words, under the sleeve and its record.
  const tx = ax;
  const tw = x0 + w - 34 - tx;
  let y = ay + as + 56;
  if (!s) {
    g.fillStyle = "#ffffff";
    g.font = `800 38px ${f.display}`;
    g.fillText("Not playing right now", tx, y);
    g.fillStyle = "#b3b3b3";
    g.font = `500 23px ${f.display}`;
    lines(g, "When I'm listening, the song shows up here.", tw, 2).forEach((ln, i) => g.fillText(ln, tx, y + 44 + i * 32));
  } else {
    g.fillStyle = "#ffffff";
    g.font = `800 40px ${f.display}`;
    const title = lines(g, s.track, tw, 2);
    title.forEach((ln, i) => g.fillText(ln, tx, y + i * 46));
    y += (title.length - 1) * 46 + 42;
    g.fillStyle = "#d6d6d6";
    g.font = `600 26px ${f.display}`;
    g.fillText(lines(g, s.artists.join(", "), tw, 1)[0] ?? "", tx, y);
    g.fillStyle = "#8f8f8f";
    g.font = `500 22px ${f.display}`;
    g.fillText(lines(g, s.album, tw, 1)[0] ?? "", tx, y + 34);
  }

  // Progress, when Spotify gives it.
  const barY = y0 + h - 150;
  const barX = ax;
  const barW = w - 68;
  const at = s ? progressNow(s) : null;
  if (s && at !== null && s.durationMs) {
    rounded(g, barX, barY, barW, 8, 4);
    g.fillStyle = "#4d4d4d";
    g.fill();
    rounded(g, barX, barY, Math.max(8, (barW * at) / s.durationMs), 8, 4);
    g.fillStyle = s.status === "playing" ? SPOTIFY_GREEN : "#b3b3b3";
    g.fill();
    g.font = `500 20px ${f.mono}`;
    g.fillStyle = "#a7a7a7";
    g.fillText(clock(at), barX, barY + 36);
    const end = clock(s.durationMs);
    g.fillText(end, barX + barW - g.measureText(end).width, barY + 36);
  }

  // What a click does.
  pill(g, f, "OPEN SPOTIFY", ax, y0 + h - 92, hover ? SPOTIFY_GREEN : "#ffffff", "#121212");
  return lx;
}

/* ---------------------------------------------------------------- Krillion */

function paintKrillion(g: CanvasRenderingContext2D, f: DeskFonts, k: NowKrillion | null, hover: boolean, reveal?: number) {
  const { x: x0, y: y0, w, h } = NOW_LAYOUT.krillion;
  g.save();
  rounded(g, x0, y0, w, h, 26);
  g.clip();
  // The sea: light at the surface, dark at depth.
  const sea = g.createLinearGradient(0, y0, 0, y0 + h);
  sea.addColorStop(0, hover ? "#2a8bd6" : "#1f7cc6");
  sea.addColorStop(0.35, "#0d4c8c");
  sea.addColorStop(1, "#030d24");
  g.fillStyle = sea;
  g.fillRect(x0, y0, w, h);

  // The depth gauge down the right edge: the surface to 7,000 m. The line and hook sink down it in the shader.
  const { x: gx, top, bottom } = NOW_LAYOUT.gauge;
  g.strokeStyle = "rgba(255,255,255,0.5)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(gx, top);
  g.lineTo(gx, bottom);
  g.stroke();
  g.font = `500 15px ${f.mono}`;
  g.fillStyle = "rgba(255,255,255,0.65)";
  for (let m = 0; m <= KRILLION_MAX.depth; m += 1000) {
    const y = top + ((bottom - top) * m) / KRILLION_MAX.depth;
    g.fillRect(gx - 10, y - 1, 10, 2);
    const lbl = m === 0 ? "0 m" : `${m / 1000}k`;
    g.fillText(lbl, gx - 16 - g.measureText(lbl).width, y + 5);
  }

  // Header.
  g.fillStyle = "#ffffff";
  g.font = `800 25px ${f.mono}`;
  tracked(g, "KRILLION", x0 + 34, y0 + 62, 5);
  g.font = `500 19px ${f.mono}`;
  g.fillStyle = "rgba(255,255,255,0.8)";
  const sub = !k ? "THE DAILY DIVE" : `${k.isToday ? "TODAY" : "LAST DIVE"} / DIVE #${k.dive} / ${shortDate(k.date).toUpperCase()}`;
  tracked(g, sub, x0 + 34, y0 + 96, 1.6);

  if (k) {
    // While the dive plays, the numbers count only the rounds that have landed.
    const rounds = k.rounds ?? [];
    const shown = reveal === undefined || !rounds.length ? rounds.length : Math.max(0, Math.min(rounds.length, reveal));
    const all = shown >= rounds.length;
    const points = all ? k.points : rounds.slice(0, shown).reduce((a, r) => a + roundPoints(r), 0);
    const depth = Math.min(KRILLION_MAX.depth, Math.max(0, all ? k.depth : points * 10));

    g.fillStyle = "#ffffff";
    g.font = `900 108px ${f.display}`;
    const big = n(depth);
    g.fillText(big, x0 + 30, y0 + 270);
    const bw = g.measureText(big).width;
    g.font = `800 44px ${f.display}`;
    g.fillText("m", x0 + 40 + bw, y0 + 270);
    g.font = `600 27px ${f.display}`;
    g.fillStyle = "rgba(255,255,255,0.88)";
    g.fillText(`${n(points)} of ${n(KRILLION_MAX.points)} points`, x0 + 34, y0 + 318);
    let textY = y0 + 372;
    if (k.rounds && k.rounds.length) {
      // The seven rounds, as the share's row of seven: a bar per answer, as deep as its tier scored.
      const bw = 30;
      const gap = 14;
      const bx = x0 + 34;
      const base = y0 + 490;
      const tall = 100;
      g.font = `600 15px ${f.mono}`;
      k.rounds.forEach((r, i) => {
        const hgt = Math.max(4, (tall * roundPoints(r)) / 100);
        const x = bx + i * (bw + gap);
        rounded(g, x, base - tall, bw, tall, 6);
        g.fillStyle = "rgba(255,255,255,0.10)";
        g.fill();
        if (i < shown) {
          rounded(g, x, base - hgt, bw, hgt, 6);
          g.fillStyle = r === "miss" ? "rgba(255,255,255,0.25)" : (TIER_SHADE[r] ?? "#ffffff");
          g.fill();
        }
        g.fillStyle = "rgba(255,255,255,0.75)";
        const lbl = String(i + 1);
        g.fillText(lbl, x + (bw - g.measureText(lbl).width) / 2, base + 24);
      });
      g.font = `600 15px ${f.mono}`;
      g.fillStyle = "rgba(255,255,255,0.75)";
      tracked(g, "SEVEN ROUNDS", bx, base - tall - 14, 1.5);
      textY = base + 72;
    }
    g.font = `500 21px ${f.display}`;
    g.fillStyle = "rgba(255,255,255,0.7)";
    lines(g, "Seven prompts, 25 seconds each. The rarer the answer, the deeper the dive.", w - 150, 3).forEach((ln, i) =>
      g.fillText(ln, x0 + 34, textY + i * 30),
    );
  } else {
    g.fillStyle = "#ffffff";
    g.font = `800 40px ${f.display}`;
    g.fillText("Today's dive", x0 + 34, y0 + 220);
    g.fillText("isn't in yet", x0 + 34, y0 + 266);
    g.font = `500 21px ${f.display}`;
    g.fillStyle = "rgba(255,255,255,0.72)";
    lines(g, "I play Krillion every day. My depth shows up here once I've dived.", w - 150, 3).forEach((ln, i) =>
      g.fillText(ln, x0 + 34, y0 + 322 + i * 30),
    );
  }

  // What a click does.
  pill(g, f, "ADD ME ON KRILLION", x0 + 34, y0 + h - 92, hover ? "#ffd21f" : "rgba(255,255,255,0.92)", "#06152f");
  g.restore();
}

/** Paint the whole screen. `g`'s canvas may be any size with the screen's 16:10 shape. Returns where the shader's
 * equaliser goes (just after the Spotify label), in the layout's units. */
export function paintNow(g: CanvasRenderingContext2D, f: DeskFonts, p: NowPaint) {
  const k = g.canvas.width / W;
  g.setTransform(k, 0, 0, k, 0, 0);
  g.textBaseline = "alphabetic";
  g.fillStyle = "#0b0b0c";
  g.fillRect(0, 0, W, H);
  const labelEnd = paintSpotify(g, f, p.now?.spotify ?? null, p.art, p.hover === 0);
  paintKrillion(g, f, p.now?.krillion ?? null, p.hover === 1, p.reveal);
  g.setTransform(1, 0, 0, 1, 0, 0);
  return { eq: { x: labelEnd + 14, y: NOW_LAYOUT.spotify.y + 63 } };
}

/** Which half a point of the screen is on (u from the left, 0 to 1). */
export const halfAt = (u: number): 0 | 1 => (u < SPLIT ? 0 : 1);
