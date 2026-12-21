// Renders the home page's link-preview image (1200 x 630): the desk, to scale, beside the name.
//
// node tools/v4/og/home.mjs <baseUrl of a running build> <out.png>
//   e.g. node tools/v4/og/home.mjs http://localhost:3400 src/app/opengraph-image.png
//
// The words come from the running site itself (the home page's description, built from
// src/lib/home-share.ts) and the GPA from src/lib/site-facts.ts, so the picture cannot say
// anything the site does not. Needs Microsoft Edge.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// playwright-core are not dependencies of the site: point TOOL_DEPS at a folder whose node_modules has
// them (for example a scratch folder after npm i playwright-core), or install them here.
const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(process.env.TOOL_DEPS ? pathToFileURL(join(process.env.TOOL_DEPS, "deps.js")) : import.meta.url);
const { chromium } = require("playwright-core");

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

await (async () => {
  const [base, out] = process.argv.slice(2);
  const repo = resolve(here, "../../..");
  const html = await (await fetch(base + "/")).text();
  const desc = (html.match(/<meta property="og:description" content="([^"]+)"/) || [])[1];
  if (!desc) throw new Error("no og:description on " + base);
  const m = desc.match(/^(\w+) projects, (\d+) courses and (\d+) published documents\. .*; looking for (.+)\.$/);
  if (!m) throw new Error("description changed shape: " + desc);
  const projects = WORDS.indexOf(m[1].toLowerCase());
  const facts = readFileSync(join(repo, "src/lib/site-facts.ts"), "utf8");
  const gpa = (facts.match(/gpa: "(\d\.\d+) \/ 4\.0"/) || [])[1];
  if (projects < 0 || !gpa) throw new Error("could not read the counts");
  const looking = m[4];
  const still = readFileSync(join(repo, "public/v4/desk-still-light.webp")).toString("base64");
  const stats = [
    { v: projects, l: "projects", hi: true },
    { v: m[2], l: "courses" },
    { v: m[3], l: "documents published" },
    { v: gpa, l: "GPA" },
  ];
  const page = `<!doctype html><html><head>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&family=Geist+Mono:wght@500&display=block" rel="stylesheet">
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; position: relative; overflow: hidden; color: #131313; font-family: "Archivo", sans-serif;
    background-color: #e8e6df;
    background-image:
      radial-gradient(ellipse 80% 70% at 70% 45%, transparent 55%, rgba(0,0,0,.07) 100%),
      linear-gradient(to right, rgba(19,19,19,.09) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(19,19,19,.09) 1px, transparent 1px),
      linear-gradient(to right, rgba(19,19,19,.045) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(19,19,19,.045) 1px, transparent 1px);
    background-size: auto, 100px 100px, 100px 100px, 20px 20px, 20px 20px; }
  .desk { position: absolute; right: -14px; top: -36px; height: 716px; }
  .copy { position: absolute; left: 60px; top: 54px; width: 640px; }
  .kicker { display: flex; align-items: center; gap: 12px; font: 500 15px/1 "Geist Mono", monospace; letter-spacing: .09em; text-transform: uppercase; color: #55534d; }
  .dot { width: 11px; height: 11px; border-radius: 50%; background: #ffd21f; box-shadow: 0 0 0 2px #131313; }
  h1 { margin: 22px 0 0 -6px; font-weight: 900; font-variation-settings: "wdth" 64; font-size: 138px; line-height: .84; letter-spacing: -.004em; text-transform: uppercase; }
  .sub { margin-top: 22px; max-width: 34ch; font-weight: 500; font-size: 23px; line-height: 1.28; color: #2a2926; }
  .stats { position: absolute; left: 60px; bottom: 54px; display: flex; gap: 40px; padding-top: 18px; border-top: 1.5px solid #131313; }
  .v { font-weight: 900; font-variation-settings: "wdth" 70; font-size: 60px; line-height: .9; }
  .v.hi span { background: #ffd21f; padding: 0 8px; box-shadow: 0 0 0 1.5px #131313 inset; }
  .l { margin-top: 10px; font: 500 12.5px/1.25 "Geist Mono", monospace; letter-spacing: .08em; text-transform: uppercase; color: #55534d; width: min-content; }
  .fig { position: absolute; left: 60px; bottom: 22px; font: 500 12px/1 "Geist Mono", monospace; letter-spacing: .09em; text-transform: uppercase; color: #55534d; }
</style></head><body>
<img class="desk" src="data:image/webp;base64,${still}" alt="">
<div class="copy">
  <p class="kicker"><span class="dot"></span>Northeastern University / Boston</p>
  <h1>Lokesh<br>Addagiri</h1>
  <p class="sub">Data science and business. Looking for ${looking}.</p>
</div>
<div class="stats">${stats.map((s) => `<div><div class="v${s.hi ? " hi" : ""}"><span>${s.v}</span></div><div class="l">${s.l}</div></div>`).join("")}</div>
<p class="fig">FIG. 00 / The desk, to scale</p>
</body></html>`;
  const hf = resolve(out + ".html");
  writeFileSync(hf, page);
  const b = await chromium.launch({ channel: "msedge" });
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await p.goto("file:///" + hf.replace(/\\/g, "/"), { waitUntil: "networkidle" });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(500);
  await p.screenshot({ path: out });
  await b.close();
  unlinkSync(hf);
  console.log(out, "|", stats.map((s) => `${s.v} ${s.l}`).join(", "), "| looking for", looking);
})().catch((e) => { console.error(e); process.exit(1); });
