// One road's line from OpenStreetMap (Overpass API), chained into a single polyline from west to east.
//   node tools/v5/geo/osm-route.mjs <name> <ref> <west> <south> <east> <north>
// Writes .cache/v5/<name>/route-<ref>.json: [[lon, lat], ...]. Data (c) OpenStreetMap contributors, ODbL.
import fs from "node:fs";
import path from "node:path";

const [name, ref, w, s, e, n] = process.argv.slice(2);
const out = path.join(".cache", "v5", name);
fs.mkdirSync(out, { recursive: true });
const raw = path.join(out, `osm-${ref}.json`);
if (!fs.existsSync(raw)) {
  const q = `[out:json][timeout:90];way["highway"~"^(motorway|trunk|primary)$"]["ref"~"(^|;)(CH-)?${ref}($|;)"](${s},${w},${n},${e});out geom;`;
  const res = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "site-model-builder/1.0" },
    body: "data=" + encodeURIComponent(q),
  });
  if (!res.ok) throw new Error(`overpass ${res.status}: ${(await res.text()).slice(0, 200)}`);
  fs.writeFileSync(raw, await res.text());
}
const ways = JSON.parse(fs.readFileSync(raw, "utf8")).elements.filter((x) => x.type === "way" && x.geometry?.length > 1);
console.log(`${ways.length} ways`);

// Chain: start at the westernmost point, then keep taking the nearest unused way end.
const pts = ways.map((wy) => wy.geometry.map((g) => [g.lon, g.lat]));
const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
let start = 0, best = Infinity;
pts.forEach((p, i) => { for (const q of [p[0], p.at(-1)]) if (q[0] < best) { best = q[0]; start = i; } });
const used = new Set([start]);
let line = pts[start][0][0] <= pts[start].at(-1)[0] ? [...pts[start]] : [...pts[start]].reverse();
for (;;) {
  const tail = line.at(-1);
  let pick = -1, flip = false, bd = Infinity;
  pts.forEach((p, i) => {
    if (used.has(i)) return;
    const a = d2(tail, p[0]), b = d2(tail, p.at(-1));
    if (a < bd) { bd = a; pick = i; flip = false; }
    if (b < bd) { bd = b; pick = i; flip = true; }
  });
  // Stop when the nearest piece is more than ~2 km away (a branch or the other carriageway's far end).
  if (pick < 0 || Math.sqrt(bd) > 0.02) break;
  used.add(pick);
  const seg = flip ? [...pts[pick]].reverse() : pts[pick];
  // Skip pieces that run back west (the other direction's carriageway).
  if (seg.at(-1)[0] < tail[0] - 0.005) continue;
  line.push(...seg.slice(1));
}
fs.writeFileSync(path.join(out, `route-${ref}.json`), JSON.stringify(line));
console.log(`chained ${used.size} of ${ways.length} ways, ${line.length} points, from ${line[0].map((v) => v.toFixed(3))} to ${line.at(-1).map((v) => v.toFixed(3))}`);
