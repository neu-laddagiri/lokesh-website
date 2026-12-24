// Captures the stills a phone shows for a course page's index card (src/components/v4/chapters/index-box/course-card.tsx):
// the card lying on its divider, light and dark, as public/v5/stills/cards/<slug>-<theme>.webp. A still is the card's
// canvas alone, on no background; the page puts it on the mat.
//
//   node tools/v5/card-stills.mjs <baseUrl of a running production build> [slug,slug,...]
//
// The courses are read from the running site's /coursework page. Rerun it for a course whose card changes (its code,
// title, term or files), and for a new course. The card is drawn several times larger than a phone shows it and scaled
// down, so its small print stays sharp.
//
// Needs Microsoft Edge on the real GPU and playwright-core: see the notes at the top of stage-stills.mjs (TOOL_DEPS).
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(process.env.TOOL_DEPS ? pathToFileURL(join(process.env.TOOL_DEPS, "deps.js")) : import.meta.url);
const { chromium } = require("playwright-core");

/** The mat as it is drawn for the capture, in CSS px (40 to the centimetre), and the scene's most device pixels a px. */
const MAT = { width: 660, height: 500 };
const SCALE = 1.75;
/** The saved size (course-card.tsx draws it at this): the canvas is 1.606 mats wide and 1.8 high (course-card.css). */
const OUT = { width: 824, height: 700 };
const WEBP = { quality: 78, alphaQuality: 85, effort: 6, smartSubsample: true };

const [base, only] = process.argv.slice(2);
if (!base) {
  console.error("usage: node tools/v5/card-stills.mjs <baseUrl> [slug,slug,...]");
  process.exit(1);
}
const outDir = join(resolve(here, "../.."), "public/v5/stills/cards");
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ channel: "msedge", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const jobs = (only ? only.split(",") : await courses()).flatMap((slug) => ["light", "dark"].map((theme) => ({ slug, theme })));
const count = jobs.length;
let total = 0;
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let job; (job = jobs.shift()); ) {
      const webp = await sharp(await capture(job)).resize(OUT.width, OUT.height, { fit: "fill" }).webp(WEBP).toBuffer();
      writeFileSync(join(outDir, `${job.slug}-${job.theme}.webp`), webp);
      total += webp.length;
      console.log(`${job.slug}-${job.theme}.webp  ${(webp.length / 1024).toFixed(1)} KB`);
    }
  }),
);
console.log(`${count} stills, ${(total / 1024).toFixed(0)} KB`);
await browser.close();

/** Every course the archive links to. */
async function courses() {
  const page = await browser.newPage();
  await page.goto(`${base}/coursework`, { waitUntil: "load" });
  const slugs = await page.evaluate(() => [
    ...new Set([...document.querySelectorAll('a[href^="/coursework/"]')].map((a) => a.getAttribute("href").split("/")[2].split(/[?#]/)[0])),
  ]);
  await page.close();
  return slugs;
}

/** The card at rest, as a PNG with transparency. */
async function capture({ slug, theme }) {
  const ctx = await browser.newContext({
    viewport: { width: 1600, height: 1300 },
    deviceScaleFactor: SCALE,
    colorScheme: theme,
    // The card lies down at once.
    reducedMotion: "reduce",
  });
  await ctx.addInitScript((t) => localStorage.setItem("lokeshwebsite-theme", t), theme);
  const page = await ctx.newPage();
  try {
    await page.goto(`${base}/coursework/${slug}`, { waitUntil: "load" });
    await page.addStyleTag({
      content: `.crs-card { position: fixed !important; left: 200px; top: 150px; width: ${MAT.width}px !important; z-index: 99999; }
        .crs-card-mat { width: ${MAT.width}px !important; height: ${MAT.height}px !important; max-width: none !important; }`,
    });
    await page.waitForSelector(".crs-card[data-ready]", { timeout: 30_000 });
    await page.waitForLoadState("networkidle");
    await page.addStyleTag({
      content: `html, body, body * { background: transparent !important; box-shadow: none !important; }
        body * { visibility: hidden !important; }
        .crs-card-gl canvas { visibility: visible !important; }`,
    });
    // Settled: two pictures in a row the same (a print still arriving would differ).
    const box = await page.evaluate(() => {
      const r = document.querySelector(".crs-card-gl").getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    });
    let last = null;
    for (let i = 0; i < 20; i++) {
      await page.waitForTimeout(500);
      const shot = await page.screenshot({ omitBackground: true, clip: box });
      if (last && shot.equals(last)) return shot;
      last = shot;
    }
    throw new Error(`${slug} (${theme}): the card never came to rest`);
  } finally {
    await ctx.close();
  }
}
