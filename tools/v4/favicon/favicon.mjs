// The v4 favicon: the header's yellow "LA" referee card, tilted -7 degrees, with Archivo's real
// letter outlines (wght 900, wdth 70) so it needs no font. Writes icon.svg, favicon.ico
// (16/32/48 PNGs inside) and apple-icon.png (180, on the mat) into <outDir>.
//
// node tools/v4/favicon/favicon.mjs <archivo .woff2 or .ttf> <outDir>
// The Archivo file is the one next/font downloads into .next/static/media (the latin subset with
// wght and wdth axes).
// fontkit cannot apply variations to a woff2, so a woff2 is decompressed to TrueType first.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// playwright-core, fontkit, and wawoff2 are not dependencies of the site: point TOOL_DEPS at a folder whose node_modules has
// them (for example a scratch folder after npm i playwright-core fontkit wawoff2), or install them here.
const require = createRequire(process.env.TOOL_DEPS ? pathToFileURL(join(process.env.TOOL_DEPS, "deps.js")) : import.meta.url);
const fontkit = require("fontkit");
const { chromium } = require("playwright-core");

const [fontFile, outDir] = process.argv.slice(2);
let font;
// The glyphs come from the header type: Archivo at weight 900 and width 70.
const loadFont = async () => {
  const raw = readFileSync(fontFile);
  const ttf = fontFile.endsWith(".woff2") ? Buffer.from(await require("wawoff2").decompress(raw)) : raw;
  font = fontkit.create(ttf).getVariation({ wght: 900, wdth: 70 });
};
const YELLOW = "#ffd21f";
const INK = "#131313";
const MAT = "#e8e6df";

/** "LA" as one path in font units, y down, with the header's 0.02em tracking. */
function letters() {
  // Placed by their advances (Archivo has no kerning pair for "LA").
  const glyphs = ["L", "A"].map((ch) => font.glyphForCodePoint(ch.codePointAt(0)));
  let x = 0;
  const parts = [];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  glyphs.forEach((g) => {
    const p = g.path.scale(1, -1).translate(x, 0);
    const bb = p.bbox;
    minX = Math.min(minX, bb.minX); maxX = Math.max(maxX, bb.maxX);
    minY = Math.min(minY, bb.minY); maxY = Math.max(maxY, bb.maxY);
    parts.push(p.toSVG());
    x += g.advanceWidth + 0.02 * font.unitsPerEm;
  });
  return { d: parts.join(""), minX, maxX, minY, maxY };
}

/**
 * The card in a square of side `size`: card height `h`, 3:4, corner radius in the header's
 * proportion (4 of 32), letters `ink` wide as a share of the card's width.
 */
function cardSvg({ size, h, ink, shadow, bg }) {
  const w = (h * 3) / 4;
  const r = (h * 4) / 32;
  const L = letters();
  const lw = L.maxX - L.minX, lh = L.maxY - L.minY;
  const s = (w * ink) / lw;
  const tx = -L.minX * s - (lw * s) / 2;
  const ty = -L.minY * s - (lh * s) / 2;
  const c = size / 2;
  const sh = shadow
    ? `<rect x="${(-w / 2 + h * 0.03).toFixed(3)}" y="${(-h / 2 + h * 0.06).toFixed(3)}" width="${w.toFixed(3)}" height="${h.toFixed(3)}" rx="${r.toFixed(3)}" fill="#000" fill-opacity="${shadow}"/>`
    : "";
  const back = bg ? bg(size) : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">${back}<g transform="translate(${c} ${c}) rotate(-7)">${sh}<rect x="${(-w / 2).toFixed(3)}" y="${(-h / 2).toFixed(3)}" width="${w.toFixed(3)}" height="${h.toFixed(3)}" rx="${r.toFixed(3)}" fill="${YELLOW}"/><path transform="translate(${tx.toFixed(3)} ${ty.toFixed(3)}) scale(${s.toFixed(5)})" fill="${INK}" d="${L.d}"/></g></svg>`;
}

/** The cutting mat behind the apple icon: the site's grid, 10 px cells with a stronger line every 5. */
const matBg = (size) => {
  const lines = [];
  for (let v = 0; v <= size; v += 10) {
    const strong = v % 50 === 0;
    const o = strong ? 0.11 : 0.05;
    lines.push(`<path d="M${v} 0V${size}M0 ${v}H${size}" stroke="${INK}" stroke-opacity="${o}" stroke-width="1"/>`);
  }
  return `<rect width="${size}" height="${size}" fill="${MAT}"/>${lines.join("")}`;
};

/** Packs PNGs into one .ico (PNG payloads, supported since Windows Vista and by every browser). */
function ico(pngs) {
  const head = Buffer.alloc(6);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  const dir = Buffer.alloc(16 * pngs.length);
  let offset = 6 + dir.length;
  pngs.forEach(({ size, buf }, i) => {
    const o = i * 16;
    dir.writeUInt8(size >= 256 ? 0 : size, o); dir.writeUInt8(size >= 256 ? 0 : size, o + 1);
    dir.writeUInt8(0, o + 2); dir.writeUInt8(0, o + 3);
    dir.writeUInt16LE(1, o + 4); dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(buf.length, o + 8); dir.writeUInt32LE(offset, o + 12);
    offset += buf.length;
  });
  return Buffer.concat([head, dir, ...pngs.map((p) => p.buf)]);
}

await (async () => {
  await loadFont();
  mkdirSync(outDir, { recursive: true });
  // Tab icon: the card nearly fills the square; letters bigger than the header's so they survive 16 px.
  const icon = cardSvg({ size: 32, h: 28.4, ink: 0.7, shadow: 0.2 });
  writeFileSync(join(outDir, "icon.svg"), icon + "\n");
  // Home-screen icon: the card on the mat, smaller in the square so iOS's rounded mask never clips it.
  const apple = cardSvg({ size: 180, h: 118, ink: 0.66, shadow: 0.16, bg: matBg });

  const b = await chromium.launch({ channel: "msedge" });
  const shot = async (svg, size, transparent) => {
    const p = await b.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await p.setContent(`<html><body style="margin:0;background:transparent"><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}" width="${size}" height="${size}" style="display:block"></body></html>`);
    await p.waitForTimeout(150);
    const buf = await p.screenshot({ omitBackground: transparent, clip: { x: 0, y: 0, width: size, height: size } });
    await p.close();
    return buf;
  };
  const pngs = [];
  for (const size of [16, 32, 48]) pngs.push({ size, buf: await shot(icon, size, true) });
  writeFileSync(join(outDir, "favicon.ico"), ico(pngs));
  writeFileSync(join(outDir, "apple-icon.png"), await shot(apple, 180, false));
  // A contact sheet to look at: each size on light and dark tab colours, scaled up 4x without smoothing.
  const sheet = await b.newPage({ viewport: { width: 980, height: 520 }, deviceScaleFactor: 1 });
  const imgs = pngs.map((p) => `data:image/png;base64,${p.buf.toString("base64")}`);
  const appleUrl = `data:image/png;base64,${readFileSync(join(outDir, "apple-icon.png")).toString("base64")}`;
  const cell = (bg) => `<div style="background:${bg};padding:14px;display:flex;gap:18px;align-items:center">${imgs.map((u, i) => `<img src="${u}" style="width:${[16, 32, 48][i] * 4}px;image-rendering:pixelated">`).join("")}${imgs.map((u, i) => `<img src="${u}" style="width:${[16, 32, 48][i]}px">`).join("")}</div>`;
  await sheet.setContent(`<body style="margin:0;font:12px sans-serif;display:flex;gap:10px">${'<div>' + cell("#f1f3f4") + cell("#202124") + "</div>"}<img src="${appleUrl}" style="width:180px;border-radius:40px;margin:14px"></body>`);
  await sheet.waitForTimeout(200);
  await sheet.screenshot({ path: join(outDir, "sheet.png") });
  await b.close();
  console.log("wrote", readdirSync(outDir).join(", "), "| icon.svg bytes", Buffer.byteLength(icon));
})().catch((e) => { console.error(e); process.exit(1); });
