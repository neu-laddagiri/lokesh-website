// Tiles images into one contact sheet with captions, for reviewing a sequence of frames at a glance.
//   node tools/v5/contact-sheet.mjs <out.png> <cols> <tileWidth> <img1> <img2> ...
import sharp from "sharp";
import path from "node:path";

const [out, colsArg, tileArg, ...files] = process.argv.slice(2);
const cols = Number(colsArg);
const tw = Number(tileArg);
const metas = await Promise.all(files.map((f) => sharp(f).metadata()));
const th = Math.round((tw * metas[0].height) / metas[0].width);
const cap = 22;
const rows = Math.ceil(files.length / cols);
const tiles = await Promise.all(
  files.map(async (f, i) => {
    const img = await sharp(f).resize(tw, th).png().toBuffer();
    const label = Buffer.from(
      `<svg width="${tw}" height="${cap}"><rect width="100%" height="100%" fill="#111"/><text x="8" y="16" font-family="Arial" font-size="14" fill="#fff">${path.basename(f)}</text></svg>`,
    );
    return [
      { input: img, left: (i % cols) * tw, top: Math.floor(i / cols) * (th + cap) + cap },
      { input: label, left: (i % cols) * tw, top: Math.floor(i / cols) * (th + cap) },
    ];
  }),
);
await sharp({ create: { width: cols * tw, height: rows * (th + cap), channels: 3, background: "#222" } })
  .composite(tiles.flat())
  .png()
  .toFile(out);
console.log(out);
