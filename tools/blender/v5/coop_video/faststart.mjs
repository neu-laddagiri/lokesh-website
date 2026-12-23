// Moves an MP4's index (the moov box) in front of its media data and shifts the chunk offsets to match, so a
// browser can start playing before the whole file has arrived. Blender's encoder writes the index last.
//   node tools/blender/v5/coop_video/faststart.mjs <in.mp4> [out.mp4]
import fs from "node:fs";

const [src, dst = src] = process.argv.slice(2);
if (!src) throw new Error("usage: faststart.mjs <in.mp4> [out.mp4]");
const buf = fs.readFileSync(src);

function boxes(b, start, end) {
  const out = [];
  let p = start;
  while (p + 8 <= end) {
    let size = b.readUInt32BE(p);
    const type = b.toString("latin1", p + 4, p + 8);
    let hdr = 8;
    if (size === 1) {
      size = Number(b.readBigUInt64BE(p + 8));
      hdr = 16;
    } else if (size === 0) size = end - p;
    if (size < hdr) throw new Error(`bad box ${type} at ${p}`);
    out.push({ type, start: p, size, hdr });
    p += size;
  }
  return out;
}

const top = boxes(buf, 0, buf.length);
const moov = top.find((b) => b.type === "moov");
const mdat = top.find((b) => b.type === "mdat");
if (!moov || !mdat) throw new Error("no moov or mdat box");
if (moov.start < mdat.start) {
  if (dst !== src) fs.copyFileSync(src, dst);
  console.log("already faststart:", dst);
  process.exit(0);
}

const moovBuf = Buffer.from(buf.subarray(moov.start, moov.start + moov.size));
let patched = 0;
function patch(b, start, end) {
  for (const bx of boxes(b, start, end)) {
    if (["trak", "mdia", "minf", "stbl"].includes(bx.type)) patch(b, bx.start + bx.hdr, bx.start + bx.size);
    else if (bx.type === "stco") {
      const n = b.readUInt32BE(bx.start + 12);
      for (let i = 0; i < n; i++) {
        const o = bx.start + 16 + 4 * i;
        b.writeUInt32BE(b.readUInt32BE(o) + moov.size, o);
      }
      patched += n;
    } else if (bx.type === "co64") {
      const n = b.readUInt32BE(bx.start + 12);
      for (let i = 0; i < n; i++) {
        const o = bx.start + 16 + 8 * i;
        b.writeBigUInt64BE(b.readBigUInt64BE(o) + BigInt(moov.size), o);
      }
      patched += n;
    }
  }
}
patch(moovBuf, moov.hdr, moovBuf.length);

const parts = [];
for (const b of top) {
  if (b.type === "moov") continue;
  if (b === mdat) parts.push(moovBuf);
  parts.push(buf.subarray(b.start, b.start + b.size));
}
fs.writeFileSync(dst, Buffer.concat(parts));
console.log(`faststart: moved moov (${moov.size} bytes) ahead of mdat, ${patched} chunk offsets shifted:`, dst);
