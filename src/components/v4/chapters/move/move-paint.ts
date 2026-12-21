/**
 * Printed surfaces for "Your move": the envelope (with the stamped role),
 * the business card, and the top of the rubber stamp. 100 px per cm.
 * Everything printed is true or plainly decorative.
 */

export type Fonts = { display: string; mono: string };

const INK = "#161616";
const STAMP_INK = "#c4231c";

function make(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  return [c, c.getContext("2d")!] as const;
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function grain(g: CanvasRenderingContext2D, w: number, h: number, amount: number, seed: number) {
  const r = rng(seed);
  const img = g.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (r() - 0.5) * amount;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
}

function spaced(g: CanvasRenderingContext2D, text: string, x: number, y: number, tracking: number) {
  let cx = x;
  for (const ch of text) {
    g.fillText(ch, cx, y);
    cx += g.measureText(ch).width + tracking;
  }
  return cx;
}

/** The stamped impression: a double-ruled box, slightly rotated, with ink that skips. */
function impression(g: CanvasRenderingContext2D, f: Fonts, lines: [string, string], cx: number, cy: number, seed: number) {
  const [c2, s] = make(900, 380);
  s.strokeStyle = STAMP_INK;
  s.fillStyle = STAMP_INK;
  s.lineWidth = 10;
  s.beginPath();
  s.roundRect(14, 14, 872, 352, 26);
  s.stroke();
  s.lineWidth = 4;
  s.beginPath();
  s.roundRect(34, 34, 832, 312, 16);
  s.stroke();
  s.textAlign = "center";
  s.font = `600 44px ${f.mono}`;
  s.fillText(lines[0], 450, 130);
  let px = 120;
  s.font = `900 ${px}px ${f.display}`;
  while (s.measureText(lines[1]).width > 780 && px > 40) {
    px -= 4;
    s.font = `900 ${px}px ${f.display}`;
  }
  s.fillText(lines[1], 450, 262);
  s.font = `600 30px ${f.mono}`;
  s.fillText("RECEIVED / BOSTON", 450, 322);
  // Rubber never inks evenly: knock out specks.
  const r = rng(seed);
  s.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 1400; i++) {
    s.globalAlpha = 0.25 + r() * 0.75;
    s.beginPath();
    s.arc(r() * 900, r() * 380, 0.6 + r() * 2.6, 0, Math.PI * 2);
    s.fill();
  }
  s.globalAlpha = 1;
  s.globalCompositeOperation = "source-over";
  g.save();
  g.translate(cx, cy);
  g.rotate(-0.12);
  g.globalAlpha = 0.88;
  g.drawImage(c2, -450, -190);
  g.restore();
}

/** C6 envelope, 16.2 x 11.4 cm. `stamp` draws the role impression. */
export function paintEnvelope(f: Fonts, stamp: { role: string; season: string } | null, seed = 1) {
  const [c, g] = make(1620, 1140);
  g.fillStyle = "#efe8d8";
  g.fillRect(0, 0, c.width, c.height);
  grain(g, c.width, c.height, 10, 41);

  // Postage stamp, top right, with perforated edge.
  const sx = 1300;
  const sy = 70;
  g.fillStyle = "#fbf7ee";
  g.fillRect(sx - 14, sy - 14, 268, 318);
  g.fillStyle = "#efe8d8";
  for (let i = 0; i <= 12; i++) {
    for (const [x, y] of [
      [sx - 14 + i * 22.3, sy - 14],
      [sx - 14 + i * 22.3, sy + 304],
    ]) {
      g.beginPath();
      g.arc(x, y, 7, 0, Math.PI * 2);
      g.fill();
    }
  }
  for (let i = 0; i <= 14; i++) {
    for (const [x, y] of [
      [sx - 14, sy - 14 + i * 22.7],
      [sx + 254, sy - 14 + i * 22.7],
    ]) {
      g.beginPath();
      g.arc(x, y, 7, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.fillStyle = "#ffcc00";
  g.fillRect(sx + 6, sy + 6, 228, 278);
  g.fillStyle = INK;
  g.font = `900 120px ${f.display}`;
  g.textAlign = "center";
  g.fillText("LA", sx + 120, sy + 172);
  g.font = `600 30px ${f.mono}`;
  g.fillText("2027", sx + 120, sy + 246);
  g.textAlign = "left";

  // Return address lines, left blank for the sender.
  g.fillStyle = "#6a6458";
  g.font = `600 34px ${f.mono}`;
  spaced(g, "FROM", 90, 120, 6);
  g.strokeStyle = "rgba(60,55,45,0.35)";
  g.lineWidth = 3;
  for (let i = 0; i < 2; i++) {
    g.beginPath();
    g.moveTo(90, 190 + i * 70);
    g.lineTo(640, 190 + i * 70);
    g.stroke();
  }

  // Address block.
  g.fillStyle = INK;
  g.font = `850 92px ${f.display}`;
  g.fillText("Lokesh Addagiri", 640, 780);
  g.font = `600 46px ${f.mono}`;
  g.fillText("addagiri.l@northeastern.edu", 644, 860);
  g.fillStyle = "#4b463d";
  g.font = `600 40px ${f.mono}`;
  g.fillText("BOSTON, MASSACHUSETTS", 644, 930);

  if (stamp) impression(g, f, [stamp.season.toUpperCase(), stamp.role.toUpperCase()], 470, 560, seed);
  return c;
}

/** Business card front, 8.9 x 5.1 cm. */
export function paintCardFront(f: Fonts) {
  const [c, g] = make(890, 510);
  g.fillStyle = "#fbfaf6";
  g.fillRect(0, 0, c.width, c.height);
  grain(g, c.width, c.height, 6, 52);
  g.fillStyle = "#ffcc00";
  g.fillRect(0, 0, 26, c.height);
  g.fillStyle = INK;
  g.font = `900 78px ${f.display}`;
  g.fillText("LOKESH", 70, 150);
  g.fillText("ADDAGIRI", 70, 228);
  g.fillStyle = "#4b463d";
  g.font = `600 30px ${f.mono}`;
  g.fillText("DATA SCIENCE AND BUSINESS", 72, 300);
  g.fillText("NORTHEASTERN UNIVERSITY", 72, 342);
  g.fillStyle = INK;
  g.font = `600 30px ${f.mono}`;
  g.fillText("addagiri.l@northeastern.edu", 72, 440);
  return c;
}

/** Business card back. */
export function paintCardBack(f: Fonts) {
  const [c, g] = make(890, 510);
  g.fillStyle = "#ffcc00";
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = "rgba(22,22,22,0.9)";
  g.lineWidth = 5;
  for (let x = -c.height; x < c.width; x += 34) {
    g.beginPath();
    g.moveTo(x, c.height);
    g.lineTo(x + c.height, 0);
    g.stroke();
  }
  g.fillStyle = INK;
  g.beginPath();
  g.roundRect(285, 125, 320, 260, 24);
  g.fill();
  g.fillStyle = "#ffcc00";
  g.font = `900 150px ${f.display}`;
  g.textAlign = "center";
  g.fillText("LA", 445, 312);
  return c;
}

/** Label on top of the stamp's wooden mount, 6.4 x 3 cm. */
export function paintStampTop(f: Fonts) {
  const [c, g] = make(640, 300);
  g.fillStyle = "#c9a26f";
  g.fillRect(0, 0, c.width, c.height);
  const r = rng(77);
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = r() > 0.5 ? "rgba(120,80,40,0.18)" : "rgba(255,230,190,0.12)";
    g.lineWidth = 1 + r() * 3;
    g.beginPath();
    const y = r() * c.height;
    g.moveTo(0, y);
    g.bezierCurveTo(200, y + (r() - 0.5) * 20, 440, y + (r() - 0.5) * 20, 640, y + (r() - 0.5) * 10);
    g.stroke();
  }
  g.fillStyle = "#fbf7ee";
  g.fillRect(40, 70, 300, 160);
  g.fillStyle = STAMP_INK;
  g.font = `900 64px ${f.display}`;
  g.fillText("RECEIVED", 58, 168);
  g.font = `600 22px ${f.mono}`;
  g.fillText("ROLE STAMP", 60, 208);
  return c;
}
