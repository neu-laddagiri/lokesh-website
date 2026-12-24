/**
 * Canvas painters for the desk objects. Each returns a canvas at a fixed
 * number of pixels per centimetre, so print scales with the object. On a
 * laptop one centimetre is about 19 CSS pixels, so print is set large and
 * sparse, the way real objects are designed to read at arm's length.
 * Everything printed is either true (from the site's data) or plainly
 * decorative (barcodes, rules, perforations).
 */
import { fitText } from "./kit/text-fit";
import { pen } from "./kit/pen";

export type DeskFonts = { display: string; mono: string };

export const INK = "#161616";
export const YELLOW = "#ffcf00";
export const RED = "#e0261f";
export const PAPER = "#f3f0e8";

/**
 * A canvas for a print of w x h at 100 px per cm, stored at density k (1 = full). Painters draw in
 * the full-density coordinates (the context is scaled), so k only changes how many pixels there
 * are: a phone shows the hero desk at about 21 px per cm, so its prints are made at k = 0.5, a
 * quarter of the pixels to paint and upload and still twice what the screen can show. `s` is the
 * print's size in those coordinates; `c.width` is the stored size.
 */
function make(w: number, h: number, k = 1) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const g = pen(c);
  g.scale(c.width / w, c.height / h);
  g.textBaseline = "alphabetic";
  return [c, g, { width: w, height: h }] as const;
}

/** Deterministic noise so textures look the same on every visit. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function barcode(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, unit = 3) {
  const r = rng(seed);
  let cx = x;
  while (cx < x + w) {
    const bar = unit * (1 + Math.floor(r() * 3));
    const gap = unit * (1 + Math.floor(r() * 2));
    if (cx + bar > x + w) break;
    g.fillRect(cx, y, bar, h);
    cx += bar + gap;
  }
}

/** Letter-spaced text. Returns the x where it ends. */
function spaced(g: CanvasRenderingContext2D, text: string, x: number, y: number, tracking: number) {
  let cx = x;
  for (const ch of text) {
    g.fillText(ch, cx, y);
    cx += g.measureText(ch).width + tracking;
  }
  return cx;
}

function spacedWidth(g: CanvasRenderingContext2D, text: string, tracking: number) {
  let w = 0;
  for (const ch of text) w += g.measureText(ch).width + tracking;
  return w - tracking;
}

/** Shrink a font until text fits a width. */
function fit(g: CanvasRenderingContext2D, text: string, font: (px: number) => string, start: number, maxW: number) {
  return fitText(g, text, (px) => (g.font = font(px)), start, maxW);
}

/** 21 x 8.2 cm boarding pass, 100 px per cm. */
export function paintPass(f: DeskFonts, k = 1) {
  const [c, g, s] = make(2100, 820, k);
  g.fillStyle = PAPER;
  g.fillRect(0, 0, s.width, s.height);

  // Header band
  g.fillStyle = INK;
  g.fillRect(0, 0, s.width, 150);
  g.fillStyle = YELLOW;
  g.fillRect(0, 0, 40, 150);
  g.fillStyle = PAPER;
  g.font = `600 44px ${f.mono}`;
  spaced(g, "BOARDING PASS", 84, 92, 8);
  const gw = spacedWidth(g, "GREECE 2026", 8);
  spaced(g, "GREECE 2026", 1450 - gw, 92, 8);

  // Passenger
  g.fillStyle = INK;
  g.font = `800 64px ${f.display}`;
  g.fillText("ADDAGIRI / LOKESH", 80, 250);

  // Route
  // Size the route so BOS, the Dublin stop, and ATH fit left of the perforation.
  let routePx = 300;
  const routeFont = (px: number) => `900 ${px}px ${f.display}`;
  g.font = routeFont(routePx);
  const route = () => g.measureText("BOS").width + g.measureText("ATH").width;
  // The width grows with the size: start at the size that should fit.
  routePx -= 4 * Math.max(0, Math.floor((routePx - (routePx * (1380 - 250)) / route()) / 4));
  g.font = routeFont(routePx);
  while (route() + 250 > 1380 && routePx > 120) {
    routePx -= 4;
    g.font = routeFont(routePx);
  }
  g.fillText("BOS", 66, 560);
  const bosW = g.measureText("BOS").width;
  const athX = 66 + bosW + 250;
  g.fillText("ATH", athX, 560);

  const lx0 = 66 + bosW + 40;
  const lx1 = athX - 40;
  g.strokeStyle = INK;
  g.lineWidth = 8;
  g.setLineDash([22, 16]);
  g.beginPath();
  g.moveTo(lx0, 455);
  g.lineTo(lx1, 455);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = YELLOW;
  g.beginPath();
  g.arc((lx0 + lx1) / 2, 455, 28, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 7;
  g.stroke();
  g.fillStyle = INK;
  g.font = `700 40px ${f.mono}`;
  g.textAlign = "center";
  g.fillText("DUB", (lx0 + lx1) / 2, 540);
  g.textAlign = "left";

  g.fillStyle = "#5e5b53";
  g.font = `600 34px ${f.mono}`;
  spaced(g, "AMERICAN COLLEGE OF GREECE", 80, 690, 4);
  spaced(g, "MAY TO JUNE 2026", 80, 748, 4);

  // Perforation
  g.fillStyle = "#cfcabe";
  for (let y = 172; y < s.height - 8; y += 30) {
    g.beginPath();
    g.arc(1500, y, 7, 0, Math.PI * 2);
    g.fill();
  }

  // Stub
  g.fillStyle = PAPER;
  g.font = `600 44px ${f.mono}`;
  spaced(g, "STUB", 1560, 92, 8);
  g.fillStyle = INK;
  g.font = `900 190px ${f.display}`;
  g.fillText("ATH", 1556, 380);
  barcode(g, 1564, 470, 470, 250, 11, 6);
  return c;
}

/** 6.6 x 14.1 cm phone screen, IG Wrapped, 100 px per cm. */
export function paintPhone(f: DeskFonts, k = 1) {
  const [c, g, s] = make(660, 1410, k);
  const grd = g.createLinearGradient(0, 0, s.width * 0.5, s.height);
  grd.addColorStop(0, "#22113f");
  grd.addColorStop(0.5, "#3a0f45");
  grd.addColorStop(1, "#14091f");
  g.fillStyle = grd;
  g.fillRect(0, 0, s.width, s.height);
  const blob = (x: number, y: number, r: number, col: string) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = rg;
    g.fillRect(0, 0, s.width, s.height);
  };
  blob(600, 300, 460, "rgba(255,80,130,0.65)");
  blob(40, 1180, 560, "rgba(120,70,255,0.55)");

  // Status bar and camera cutout
  g.fillStyle = "#fff";
  g.font = `600 34px ${f.mono}`;
  g.fillText("9:41", 56, 80);
  g.fillRect(s.width - 118, 56, 62, 28);
  g.fillStyle = "#000";
  g.beginPath();
  g.roundRect(s.width / 2 - 96, 28, 192, 58, 29);
  g.fill();

  g.fillStyle = "#fff";
  g.font = `600 40px ${f.mono}`;
  spaced(g, "IG WRAPPED", 56, 214, 7);

  const big = "1,028";
  fit(g, big, (px) => `900 ${px}px ${f.display}`, 230, s.width - 100);
  g.fillText(big, 48, 470);
  g.font = `700 46px ${f.display}`;
  g.fillText("files in a real export", 56, 540);

  const tile = (y: number, bigText: string, small: string) => {
    g.fillStyle = "rgba(255,255,255,0.12)";
    g.beginPath();
    g.roundRect(44, y, s.width - 88, 236, 30);
    g.fill();
    g.fillStyle = "#fff";
    fit(g, bigText, (px) => `850 ${px}px ${f.display}`, 120, s.width - 150);
    g.fillText(bigText, 80, y + 128);
    g.fillStyle = "rgba(255,255,255,0.78)";
    g.font = `600 32px ${f.mono}`;
    g.fillText(small, 84, y + 196);
  };
  tile(640, "232", "JSON FILES READ");
  tile(904, "246 MB", "NEVER UPLOADED");

  g.fillStyle = "rgba(255,255,255,0.9)";
  g.beginPath();
  g.roundRect(s.width / 2 - 110, s.height - 44, 220, 11, 6);
  g.fill();
  return c;
}

/** Equirectangular felt texture with the seam, 1024 x 512. */
export function paintTennis() {
  const [c, g] = make(1024, 512);
  g.fillStyle = "#cfe82a";
  g.fillRect(0, 0, c.width, c.height);
  const r = rng(21);
  for (let i = 0; i < 2600; i++) {
    const x = r() * c.width;
    const y = r() * c.height;
    const rad = 2 + r() * 10;
    g.fillStyle = r() > 0.5 ? "rgba(255,255,190,0.10)" : "rgba(90,110,0,0.10)";
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  }
  const pts: [number, number][] = [];
  const N = 1600;
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2;
    const a = 0.75;
    const b = 0.25;
    let x = a * Math.cos(t) + b * Math.cos(3 * t);
    let y = a * Math.sin(t) - b * Math.sin(3 * t);
    let z = 2 * Math.sqrt(a * b) * Math.sin(2 * t);
    const len = Math.hypot(x, y, z);
    x /= len;
    y /= len;
    z /= len;
    // The curve's z is the pole axis, so the seam stays within 60 degrees of the equator.
    const lon = Math.atan2(x, y);
    const lat = Math.asin(z);
    pts.push([((lon + Math.PI) / (Math.PI * 2)) * c.width, ((Math.PI / 2 - lat) / Math.PI) * c.height]);
  }
  const drawSeam = (width: number, color: string) => {
    g.strokeStyle = color;
    g.lineCap = "round";
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      if (Math.abs(x1 - x0) > c.width / 2) continue;
      const lat = Math.abs(y1 / c.height - 0.5) * Math.PI;
      g.lineWidth = width / Math.max(0.3, Math.cos(lat));
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    }
  };
  drawSeam(24, "rgba(100,110,30,0.35)");
  drawSeam(15, "#f6f5ea");
  return c;
}

/** Grey bump noise for felt fuzz, 512 x 256. */
export function paintFuzz() {
  const [c, g] = make(512, 256);
  const img = g.createImageData(c.width, c.height);
  const r = rng(5);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 110 + r() * 145;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** Top index card, 12.7 x 7.6 cm, 100 px per cm. */
export function paintIndexCard(
  f: DeskFonts,
  terms: readonly { label: string; count: number }[],
  courses: number,
  docs: number,
  k = 1,
) {
  const [c, g, s] = make(1270, 760, k);
  g.fillStyle = "#fbf9f2";
  g.fillRect(0, 0, s.width, s.height);
  g.strokeStyle = "rgba(60,110,200,0.30)";
  g.lineWidth = 3;
  for (let y = 236; y < s.height - 20; y += 86) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(s.width, y);
    g.stroke();
  }
  g.strokeStyle = "rgba(220,50,50,0.5)";
  g.beginPath();
  g.moveTo(0, 150);
  g.lineTo(s.width, 150);
  g.stroke();

  g.fillStyle = INK;
  g.font = `600 44px ${f.mono}`;
  spaced(g, "COURSEWORK", 56, 108, 8);

  g.font = `900 250px ${f.display}`;
  g.fillText(String(courses), 48, 410);
  const w = g.measureText(String(courses)).width;
  g.font = `800 76px ${f.display}`;
  g.fillText("courses", 72 + w, 404);

  // Course count per term, one swatch per divider colour.
  const colors = ["#ffcf00", "#e0261f", "#2f6fe4", "#1f9d6b", "#8a5cf0"];
  let x = 58;
  g.font = `700 40px ${f.mono}`;
  terms.forEach((t, i) => {
    g.fillStyle = colors[i % colors.length];
    g.fillRect(x, 520, 30, 30);
    g.fillStyle = INK;
    g.fillText(String(t.count), x + 42, 549);
    x += 42 + g.measureText(String(t.count)).width + 44;
  });
  g.fillStyle = "#4a4842";
  g.font = `600 40px ${f.mono}`;
  g.fillText(`${docs} documents to open`, 58, 668);
  return c;
}

/** A project card face, 6.3 x 8.8 cm, 100 px per cm. */
export function paintProjectCard(
  f: DeskFonts,
  p: { kicker: string; title: string; value: string; unit: string },
  k = 1,
) {
  const [c, g, s] = make(630, 880, k);
  g.fillStyle = INK;
  g.fillRect(0, 0, s.width, s.height);
  g.strokeStyle = YELLOW;
  g.lineWidth = 8;
  g.beginPath();
  g.roundRect(28, 28, s.width - 56, s.height - 56, 20);
  g.stroke();

  g.fillStyle = YELLOW;
  g.font = `600 30px ${f.mono}`;
  g.fillText(p.kicker, 62, 104);

  g.fillStyle = "#f4f2ec";
  g.font = `850 68px ${f.display}`;
  const words = p.title.split(" ");
  let line = "";
  let y = 190;
  for (const wd of words) {
    const test = line ? line + " " + wd : wd;
    if (g.measureText(test).width > s.width - 124) {
      g.fillText(line, 60, y);
      line = wd;
      y += 70;
    } else line = test;
  }
  g.fillText(line, 60, y);

  g.fillStyle = YELLOW;
  fit(g, p.value, (px) => `900 ${px}px ${f.display}`, 220, s.width - 120);
  g.fillText(p.value, 54, 690);
  g.fillStyle = "#f4f2ec";
  paintUnit(g, p.unit, (px) => `600 ${px}px ${f.mono}`, s.width - 124);
  return c;
}

/**
 * The card's last line, inside its border: one line when it fits, else two (broken at the space that evens them),
 * smaller only if it must be. A course badge such as "Global Learning Final Research Project" runs long.
 */
function paintUnit(g: CanvasRenderingContext2D, unit: string, font: (px: number) => string, maxW: number) {
  g.font = font(32);
  if (g.measureText(unit).width <= maxW) {
    g.fillText(unit, 62, 762);
    return;
  }
  const words = unit.split(" ");
  let cut = words.length;
  let least = Infinity;
  for (let i = 1; i < words.length; i++) {
    const d = Math.abs(g.measureText(words.slice(0, i).join(" ")).width - g.measureText(words.slice(i).join(" ")).width);
    if (d < least) {
      least = d;
      cut = i;
    }
  }
  const lines = [words.slice(0, cut).join(" "), words.slice(cut).join(" ")].filter(Boolean);
  let px = 30;
  g.font = font(px);
  while (px > 16 && Math.max(...lines.map((l) => g.measureText(l).width)) > maxW) g.font = font(--px);
  lines.forEach((l, i) => g.fillText(l, 62, 750 + i * (px + 8)));
}

/** Co-op badge, 5.4 x 8.6 cm, 100 px per cm. */
export function paintBadge(f: DeskFonts, k = 1) {
  const [c, g, s] = make(540, 860, k);
  g.fillStyle = "#fbfbf8";
  g.fillRect(0, 0, s.width, s.height);
  g.fillStyle = YELLOW;
  g.fillRect(0, 0, s.width, 200);
  g.fillStyle = "#d9d5c9";
  g.beginPath();
  g.roundRect(s.width / 2 - 80, 36, 160, 30, 15);
  g.fill();
  g.fillStyle = INK;
  g.font = `700 52px ${f.mono}`;
  const cw = spacedWidth(g, "CO-OP", 10);
  spaced(g, "CO-OP", (s.width - cw) / 2, 160, 10);

  g.fillStyle = INK;
  g.beginPath();
  g.roundRect(50, 250, 200, 240, 16);
  g.fill();
  g.fillStyle = YELLOW;
  g.font = `900 120px ${f.display}`;
  g.textAlign = "center";
  g.fillText("LA", 150, 414);
  g.textAlign = "left";

  g.fillStyle = INK;
  g.font = `900 82px ${f.display}`;
  g.fillText("Verisk", 46, 620);
  g.fillStyle = "#4f4d47";
  g.font = `600 34px ${f.mono}`;
  g.fillText("JAN TO JUN", 50, 690);
  g.fillText("2027", 50, 734);
  g.fillStyle = INK;
  barcode(g, 50, 770, s.width - 100, 56, 23, 5);
  return c;
}

/** Steel rule, 30 x 2.6 cm, 100 px per cm. */
export function paintRuler(f: DeskFonts, k = 1) {
  const [c, g, s] = make(3000, 260, k);
  const grd = g.createLinearGradient(0, 0, 0, s.height);
  grd.addColorStop(0, "#b9bdc2");
  grd.addColorStop(0.5, "#a7acb2");
  grd.addColorStop(1, "#bbc0c5");
  g.fillStyle = grd;
  g.fillRect(0, 0, s.width, s.height);
  const r = rng(31);
  // Brushed lines: fewer at lower density, so each stored row stacks about as many as at full size.
  const lines = Math.round(1100 * k);
  for (let i = 0; i < lines; i++) {
    g.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.06)";
    g.fillRect(0, r() * s.height, s.width, 1.5);
  }
  g.fillStyle = "#111214";
  for (let mm = 0; mm <= 290; mm++) {
    const x = 50 + mm * 10;
    const len = mm % 10 === 0 ? 92 : mm % 5 === 0 ? 64 : 40;
    g.fillRect(x - 3, 0, 6, len);
  }
  g.font = `700 54px ${f.mono}`;
  g.textAlign = "center";
  for (let cm = 0; cm <= 29; cm++) g.fillText(String(cm), 50 + cm * 100, 160);
  g.textAlign = "left";
  g.font = `600 34px ${f.mono}`;
  spaced(g, "TO SCALE", 2580, 232, 6);
  return c;
}
