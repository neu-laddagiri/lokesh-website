// Renders a link-preview image (1200 x 630) for every project and course page: its title beside the model its page
// tells the story with, finished (public/v5/peek and public/v5/stills), or its card where it has none.
//
//   node tools/v5/og/pages.mjs <baseUrl of a running build> [id,id,...]
//   e.g. node tools/v5/og/pages.mjs http://localhost:3100
//
// Writes public/og/<id>.jpg, which generateMetadata() names, and src/app/projects/opengraph-image.png (id: projects). The words are the page's own. Needs Microsoft Edge, and
// playwright-core in TOOL_DEPS (see tools/v4/og/home.mjs).
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../../..");
const require = createRequire(process.env.TOOL_DEPS ? pathToFileURL(join(process.env.TOOL_DEPS, "deps.js")) : import.meta.url);
const { chromium } = require("playwright-core");

/** The course whose finished model a project's page shows; the others have an opening still, or only their card. */
const MODEL = {
  "banking-fraud": "ds2500",
  "costco-chile": "intb1203",
  "honors-storymap": "honr1102",
  "malaysia-poster": "econ1115",
  "more-than-a-game": "engw1111",
  "rate-shifts": "cs3200",
  "sec-football": "mgsc2301",
  "seoul-nyc-tourism": "gbst1012",
  "shms-rollout": "mg4057",
  "spotify-match": "mktg2201",
  "tesla-vs-ford": "acct1201",
  "tshirt-campaign": "math1231",
  "vibe-check": "ds3500",
  referee: "ds3000",
};

const [base, only] = process.argv.slice(2);
const sitemap = await (await fetch(`${base}/sitemap.xml`)).text();
const paths = [...sitemap.matchAll(/<loc>https?:\/\/[^/]+(\/(?:projects|coursework)\/[^<]+)<\/loc>/g)].map((m) => m[1]);
const jobs = paths.map((path) => ({ path, id: path.split("/").pop() })).filter((j) => !only || only.split(",").includes(j.id));
mkdirSync(join(repo, "public/og"), { recursive: true });

const page = (kicker, title, img, card) => `<!doctype html><html><head>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&display=block" rel="stylesheet">
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; position: relative; overflow: hidden; color: #131313; font-family: "Archivo", sans-serif; background-color: #e8e6df;
    background-image:
      linear-gradient(to right, rgba(19,19,19,.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(19,19,19,.09) 1px, transparent 1px),
      linear-gradient(to right, rgba(19,19,19,.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(19,19,19,.045) 1px, transparent 1px);
    background-size: 100px 100px, 100px 100px, 20px 20px, 20px 20px; }
  .copy { position: absolute; left: 60px; top: 60px; width: 600px; height: 440px; }
  .kicker { font: 600 22px/1.2 "Archivo", sans-serif; color: #55534d; }
  h1 { margin-top: 18px; font-weight: 900; font-variation-settings: "wdth" 62; line-height: .9; letter-spacing: -.004em; text-transform: uppercase; text-wrap: balance; }
  .who { position: absolute; left: 60px; bottom: 54px; display: flex; align-items: center; gap: 16px; font: 700 26px/1 "Archivo", sans-serif; }
  .la { display: grid; place-items: center; width: 46px; height: 54px; border-radius: 6px; background: #ffd21f; font: 900 22px/1 "Archivo", sans-serif; rotate: -6deg; }
  img { position: absolute; right: ${card ? 90 : 4}px; top: 50%; translate: 0 -50%; ${card ? "height: 500px; border-radius: 14px;" : "width: 580px;"} }
</style></head><body>
<img src="${img}" alt="">
<div class="copy"><p class="kicker">${kicker}</p><h1>${title}</h1></div>
<div class="who"><span class="la">LA</span>Lokesh Addagiri</div>
<script>document.fonts.ready.then(() => { const h = document.querySelector("h1"), box = document.querySelector(".copy"); let s = 104; do h.style.fontSize = s + "px"; while ((h.offsetTop + h.offsetHeight > box.clientHeight || h.scrollWidth > box.clientWidth) && (s -= 2) > 34); document.body.dataset.ready = "1"; });</script>
</body></html>`;

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const uri = (file) => `data:image/webp;base64,${readFileSync(file).toString("base64")}`;
const b = await chromium.launch({ channel: "msedge", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 3, colorScheme: "light", reducedMotion: "reduce" });
await ctx.addInitScript(() => sessionStorage.setItem("coopIntroSeen", "1"));
const draw = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
/** The phone as it lies on the home page's desk, with the app on it. */
async function phone() {
  const src = uri(join(repo, "public/v4/desk-still-light.webp"));
  return draw.evaluate(async (src) => {
    const im = new Image();
    im.src = src;
    await im.decode();
    const [x, y, w, h] = [58, 428, 326, 612];
    const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
    c.getContext("2d").drawImage(im, x, y, w, h, 0, 0, w, h);
    return c.toDataURL("image/png");
  }, src);
}
let bytes = 0;
for (const { path, id } of jobs) {
  const isCourse = path.startsWith("/coursework");
  const html = await (await fetch(base + path)).text();
  const name = (html.match(/<title>([^<]*)/)?.[1] ?? "").replace(/&amp;/g, "&").replace(/&#x27;/g, "'");
  const files = [`public/v5/peek/${isCourse ? id : MODEL[id]}-light.webp`, `public/v5/stills/${id}-light.webp`].map((f) => join(repo, f));
  const file = files.find((f) => existsSync(f));
  const p = await ctx.newPage();
  await p.goto(base + path, { waitUntil: "load" });
  const title = await p.evaluate(() => document.querySelector("h1").innerText.replace(/\s+/g, " ").trim());
  let img = id === "ig-wrapped" ? await phone() : file && uri(file);
  if (!img) {
    await p.waitForTimeout(3500);
    // The card on its plate, beside the title. The canvas reaches past it, so the plate's own box is what is taken.
    const clip = await p.evaluate(() => {
      for (const e of document.querySelectorAll("#main *")) {
        const r = e.getBoundingClientRect();
        if (r.left > 700 && r.top < 400 && r.width > 180 && r.width < 560 && r.height > 250 && parseFloat(getComputedStyle(e).borderTopLeftRadius) >= 8)
          return { x: r.x, y: r.y, width: r.width, height: r.height };
      }
    });
    if (!clip) throw new Error("no card on " + path);
    const shot = await p.screenshot({ type: "png", clip });
    img = `data:image/png;base64,${shot.toString("base64")}`;
  }
  await p.close();
  const hf = resolve(repo, `public/og/${id}.html`);
  writeFileSync(hf, page(esc(isCourse ? name.split(":")[0] : name), esc(title), img, !file || id === "ig-wrapped"));
  await draw.goto(pathToFileURL(hf).href, { waitUntil: "networkidle" });
  await draw.waitForSelector("body[data-ready]");
  const jpg = await draw.screenshot({ type: "jpeg", quality: 80, path: join(repo, `public/og/${id}.jpg`) });
  unlinkSync(hf);
  bytes += jpg.length;
}
// The projects page itself: the laptop and the filing cabinet it opens with.
if (!only || only.split(",").includes("projects")) {
  const hf = resolve(repo, "public/og/projects.html");
  writeFileSync(hf, page("", "Projects, each with its figure and its sources", uri(join(repo, "public/v5/stills/projects-light.webp")), false));
  await draw.goto(pathToFileURL(hf).href, { waitUntil: "networkidle" });
  await draw.waitForSelector("body[data-ready]");
  await draw.screenshot({ path: join(repo, "src/app/projects/opengraph-image.png") });
  unlinkSync(hf);
}
await b.close();
console.log(`${jobs.length} images, ${Math.round(bytes / 1024)} KB in all`);
