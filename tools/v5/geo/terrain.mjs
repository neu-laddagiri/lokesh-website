// Real terrain for a v5 map model: downloads Terrarium elevation tiles (Mapzen / Tilezen terrain on AWS Open Data:
// SRTM, GMTED and ETOPO1 among others), stitches them, and resamples them onto a metric grid with true proportions.
//
//   node tools/v5/geo/terrain.mjs <name> <west> <south> <east> <north> [zoom=10] [cellMetres=120]
//
// Writes .cache/v5/<name>/terrain.f32 (Float32, row-major, north row first) and terrain.json (grid size, bbox,
// metres per cell, min and max elevation). Elevations are metres above sea level; the sea is negative.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const [name, w, s, e, n, zArg = "10", cellArg = "120"] = process.argv.slice(2);
if (!name || n === undefined) {
  console.error("usage: node tools/v5/geo/terrain.mjs <name> <west> <south> <east> <north> [zoom] [cellMetres]");
  process.exit(1);
}
const west = +w, south = +s, east = +e, north = +n, z = +zArg, cell = +cellArg;
const out = path.join(".cache", "v5", name);
fs.mkdirSync(path.join(out, "tiles"), { recursive: true });

const N = 2 ** z;
const tileX = (lon) => ((lon + 180) / 360) * N;
const tileY = (lat) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * N;
};
const x0 = Math.floor(tileX(west)), x1 = Math.floor(tileX(east));
const y0 = Math.floor(tileY(north)), y1 = Math.floor(tileY(south));
const tw = x1 - x0 + 1, th = y1 - y0 + 1;
console.log(`zoom ${z}: tiles x ${x0}-${x1}, y ${y0}-${y1} (${tw * th} tiles)`);

// Mosaic of elevations in Web Mercator pixels.
const W = tw * 256, H = th * 256;
const merc = new Float32Array(W * H);
for (let ty = y0; ty <= y1; ty++) {
  for (let tx = x0; tx <= x1; tx++) {
    const file = path.join(out, "tiles", `${z}-${tx}-${ty}.png`);
    if (!fs.existsSync(file)) {
      const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${tx}/${ty}.png`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: ${res.status}`);
      fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    }
    const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let py = 0; py < 256; py++) {
      for (let px = 0; px < 256; px++) {
        const i = (py * 256 + px) * info.channels;
        const h = data[i] * 256 + data[i + 1] + data[i + 2] / 256 - 32768;
        merc[((ty - y0) * 256 + py) * W + (tx - x0) * 256 + px] = h;
      }
    }
  }
}

// Bilinear sample of the mosaic at a longitude and latitude.
const sample = (lon, lat) => {
  const fx = (tileX(lon) - x0) * 256 - 0.5;
  const fy = (tileY(lat) - y0) * 256 - 0.5;
  const ix = Math.max(0, Math.min(W - 2, Math.floor(fx)));
  const iy = Math.max(0, Math.min(H - 2, Math.floor(fy)));
  const ax = Math.min(1, Math.max(0, fx - ix)), ay = Math.min(1, Math.max(0, fy - iy));
  const a = merc[iy * W + ix], b = merc[iy * W + ix + 1], c = merc[(iy + 1) * W + ix], d = merc[(iy + 1) * W + ix + 1];
  return (a * (1 - ax) + b * ax) * (1 - ay) + (c * (1 - ax) + d * ax) * ay;
};

// Metric grid: equirectangular about the box's middle latitude (true proportions at this scale).
const lat0 = (north + south) / 2;
const mPerLon = 111320 * Math.cos((lat0 * Math.PI) / 180);
const mPerLat = 110574;
const widthM = (east - west) * mPerLon, heightM = (north - south) * mPerLat;
const gw = Math.round(widthM / cell) + 1, gh = Math.round(heightM / cell) + 1;
const grid = new Float32Array(gw * gh);
let min = Infinity, max = -Infinity;
for (let j = 0; j < gh; j++) {
  const lat = north - (j / (gh - 1)) * (north - south);
  for (let i = 0; i < gw; i++) {
    const lon = west + (i / (gw - 1)) * (east - west);
    const h = sample(lon, lat);
    grid[j * gw + i] = h;
    if (h < min) min = h;
    if (h > max) max = h;
  }
}
fs.writeFileSync(path.join(out, "terrain.f32"), Buffer.from(grid.buffer));
const meta = { name, west, south, east, north, zoom: z, cols: gw, rows: gh, cellMetres: cell, widthMetres: widthM, heightMetres: heightM, min, max, lat0, mPerLon, mPerLat,
  source: "Terrarium tiles, Mapzen/Tilezen terrain on AWS Open Data (includes SRTM, GMTED2010, ETOPO1)" };
fs.writeFileSync(path.join(out, "terrain.json"), JSON.stringify(meta, null, 1));

// A shaded preview to check the data by eye.
const prev = Buffer.alloc(gw * gh * 3);
for (let k = 0; k < gw * gh; k++) {
  const h = grid[k];
  const v = h <= 0 ? 0 : Math.min(255, Math.round(40 + (215 * h) / max));
  prev[k * 3] = h <= 0 ? 30 : v;
  prev[k * 3 + 1] = h <= 0 ? 60 : v;
  prev[k * 3 + 2] = h <= 0 ? 110 : v;
}
await sharp(prev, { raw: { width: gw, height: gh, channels: 3 } }).png().toFile(path.join(out, "terrain-preview.png"));
console.log(`grid ${gw} x ${gh} at ${cell} m (${(widthM / 1000).toFixed(1)} x ${(heightM / 1000).toFixed(1)} km), elevation ${min.toFixed(0)} to ${max.toFixed(0)} m`);
