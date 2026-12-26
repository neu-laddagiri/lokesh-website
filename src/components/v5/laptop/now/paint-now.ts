import type { DeskFonts } from "@/components/v4/desk/paint";
import { NOW_LAYOUT, SPLIT } from "./now-layout";
import { SPOTIFY_GREEN, SPOTIFY_PATH, clock, progressNow, whyEmpty, type Empty, type Now, type NowSpotify } from "./now-data";
import { paintKrillion } from "./paint-krillion";

/*
 * The home page laptop's screen, split in two: on the left what I'm listening to on Spotify, on the right my Krillion
 * dive of the day (paint-krillion). Painted in a 1280 x 800 layout scaled to the canvas. Spotify's own rules ask for
 * its logo beside anything from Spotify and a link back to it (the left half opens my profile).
 */

let spotifyIcon: Path2D | null = null;
/** Made on first use: Path2D exists only in the browser. */
const icon = () => (spotifyIcon ??= new Path2D(SPOTIFY_PATH));

/** The site's own faces, and Krillion's. */
export type NowFonts = DeskFonts & { pixel: string };

export type NowPaint = {
  now: Now | null;
  /** The album art, once it has loaded. */
  art: HTMLImageElement | null;
  /** Which half the pointer is over: -1 none, 0 Spotify, 1 Krillion. */
  hover: -1 | 0 | 1;
  /** While the dive plays: how many of Krillion's rounds have landed (left out: all of them). */
  landed?: number;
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

/** With no song: a line, and one under it. */
const NO_SONG: Record<Empty, [string, string]> = {
  asking: ["Checking Spotify", "The song shows up here."],
  down: ["Spotify isn’t answering", "When it does, the song shows up here."],
  nothing: ["Not playing right now", "When I’m listening, the song shows up here."],
};

/** Paints the Spotify half; returns where the label ends, for the equaliser the shader draws beside it. */
function paintSpotify(g: CanvasRenderingContext2D, f: DeskFonts, s: NowSpotify | null, why: Empty, art: HTMLImageElement | null, hover: boolean) {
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
    g.fillText(NO_SONG[why][0], tx, y);
    g.fillStyle = "#b3b3b3";
    g.font = `500 23px ${f.display}`;
    lines(g, NO_SONG[why][1], tw, 2).forEach((ln, i) => g.fillText(ln, tx, y + 44 + i * 32));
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

/* ---------------------------------------------------------------- both */

/**
 * Paint the screen, or only one half of it (0 Spotify, 1 Krillion). `g`'s canvas may be any size with the screen's
 * 16:10 shape. Returns where the shader's equaliser goes (just after the Spotify label), in the layout's units, when
 * Spotify's half was painted.
 */
export function paintNow(g: CanvasRenderingContext2D, f: NowFonts, p: NowPaint, only?: 0 | 1) {
  const { w: W, h: H } = NOW_LAYOUT.size;
  const k = g.canvas.width / W;
  const split = Math.round(W * SPLIT * k) / k;
  g.setTransform(k, 0, 0, k, 0, 0);
  g.textBaseline = "alphabetic";
  g.fillStyle = "#0b0b0c";
  let eq: { x: number; y: number } | null = null;
  if (only !== 1) {
    g.fillRect(0, 0, split, H);
    eq = { x: paintSpotify(g, f, p.now?.spotify ?? null, whyEmpty(p.now, "spotify"), p.art, p.hover === 0) + 14, y: NOW_LAYOUT.spotify.y + 63 };
  }
  if (only !== 0) {
    g.fillStyle = "#0b0b0c";
    g.fillRect(split, 0, W - split, H);
    paintKrillion(g, f.pixel, p.now?.krillion ?? null, whyEmpty(p.now, "krillion"), p.hover === 1, p.landed);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  return eq;
}
