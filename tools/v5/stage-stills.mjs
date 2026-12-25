// Captures the stills a phone shows on a story's stage until its scene has drawn (src/components/v5/story/stage-still.tsx):
// the stage's opening frame at the phone layout, light and dark, at twice the density, as
// public/v5/stills/<key>-<theme>.webp (a 390 by 844 screen) and <key>-<theme>-short.webp (390 by 664: a phone browser
// with its toolbars showing, where the camera frames the squarer stage from nearer). The keys are the ones
// stage-still.tsx lists: a project id, or a course slug.
//
//   node tools/v5/stage-stills.mjs <baseUrl of a running production build> [key,key,...]
//   e.g. node tools/v5/stage-stills.mjs http://localhost:3200 vibe-check,cs1210
//
// A still is the scene's canvas alone, on no background: the labels, tables and keys are HTML and draw over it live,
// and the page puts the still on the mat. Rerun it for a story whose opening shot, model or lighting changes.
//
// Needs Microsoft Edge, run on the real GPU (plain headless Chromium draws WebGL in software), and playwright-core,
// which is not a dependency of the site: point TOOL_DEPS at a folder whose node_modules has it (for example a scratch
// folder after npm i playwright-core), or install it here. In Git Bash, prefix the command with MSYS_NO_PATHCONV=1.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../..");
const require = createRequire(process.env.TOOL_DEPS ? pathToFileURL(join(process.env.TOOL_DEPS, "deps.js")) : import.meta.url);
const { chromium } = require("playwright-core");

/** The two screens, and the size each still is saved at: stage-still.tsx draws them at these sizes. */
const COPIES = [
  { suffix: "", screen: { width: 390, height: 844 }, out: { width: 780, height: 912 } },
  { suffix: "-short", screen: { width: 390, height: 664 }, out: { width: 780, height: 718 } },
];
const SCALE = 2;
/** Where the story's top sits on the screen: the whole stage in view, the story still at its first step. */
const STORY_TOP = 220;
/** WebP: about 20 to 45 KB a still. The soft shadows' alpha is most of a file; a busy model steps the quality down. */
const WEBP = { quality: 76, alphaQuality: 65, effort: 6, smartSubsample: true };
const MAX_BYTES = 45 * 1024;

const [base, only] = process.argv.slice(2);
if (!base) {
  console.error("usage: node tools/v5/stage-stills.mjs <baseUrl> [key,key,...]");
  process.exit(1);
}

// The keys with a still, read from the component, so the two never disagree; a course's own story lives on its page.
const source = readFileSync(join(repo, "src/components/v5/story/stage-still.tsx"), "utf8");
const table = source.match(/const STILLS: Record<string, Still> = \{([\s\S]*?)\n\};/);
if (!table) throw new Error("could not find STILLS in stage-still.tsx");
const keys = [...table[1].matchAll(/^\s*"?([a-z0-9-]+)"?: \{/gm)].map((m) => m[1]);
const courses = readFileSync(join(repo, "src/components/v5/scenes/featured-slugs.ts"), "utf8");
const pageOf = (key) =>
  key === "projects"
    ? "/projects"
    : key === "parthenon"
      ? "/greece-2026"
      : courses.includes(`"${key}"`)
        ? `/coursework/${key}`
        : `/projects/${key}`;
const wanted = only ? only.split(",") : keys;
for (const k of wanted) if (!keys.includes(k)) throw new Error(`${k} has no entry in stage-still.tsx`);

const outDir = join(repo, "public/v5/stills");
mkdirSync(outDir, { recursive: true });

let total = 0;
let count = 0;
for (const key of wanted) {
  for (const theme of ["light", "dark"]) {
    for (const copy of COPIES) {
      const png = await capture(pageOf(key), theme, copy);
      const name = `${key}-${theme}${copy.suffix}.webp`;
      writeFileSync(join(outDir, name), await encode(png));
      const size = statSync(join(outDir, name)).size;
      total += size;
      count++;
      console.log(`${name}  ${(size / 1024).toFixed(1)} KB`);
    }
  }
}
console.log(`${count} stills, ${(total / 1024).toFixed(0)} KB`);

/** The still as WebP, under MAX_BYTES where the quality allows. */
async function encode(png) {
  for (let quality = WEBP.quality; ; quality -= 6) {
    const webp = await sharp(png).webp({ ...WEBP, quality }).toBuffer();
    if (webp.length <= MAX_BYTES || quality <= 52) return webp;
  }
}

/** A fresh browser for each still, and a second try: a scene now and then fails to start its WebGL in a reused one. */
async function capture(route, theme, copy) {
  for (let attempt = 1; ; attempt++) {
    const browser = await chromium.launch({ channel: "msedge", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
    try {
      return await (route === "/projects" ? captureDesk : captureIn)(browser, route, theme, copy);
    } catch (error) {
      if (attempt >= 2) throw error;
      console.log(`${route} (${theme}${copy.suffix}): ${error.message}; trying again`);
    } finally {
      await browser.close();
    }
  }
}

/** The stage's canvas at its opening frame on one screen, as a PNG with transparency. */
async function captureIn(browser, route, theme, copy) {
  const ctx = await browser.newContext({
    viewport: copy.screen,
    deviceScaleFactor: SCALE,
    isMobile: true,
    hasTouch: true,
    colorScheme: theme,
    reducedMotion: "no-preference",
  });
  await ctx.addInitScript((t) => localStorage.setItem("lokeshwebsite-theme", t), theme);
  const page = await ctx.newPage();
  try {
    await page.goto(base + route, { waitUntil: "load" });
    if (!(await page.evaluate((t) => document.documentElement.classList.contains("dark") === (t === "dark"), theme))) {
      throw new Error(`${route}: the page did not open in the ${theme} theme`);
    }
    // The scroll is what wakes a phone's scene; it is sent again until the scene is live, in case the page had not
    // hydrated the first time.
    // A pinned desk above the story (/greece-2026) changes its height as it wakes and as it is told, so the story is put
    // back in its place each time.
    const place = () =>
      page.evaluate((at) => {
        const story = document.querySelector(".sty");
        if (!story) throw new Error("no story on the page");
        const off = Math.round(story.getBoundingClientRect().top - at);
        if (off) scrollBy(0, off);
        else dispatchEvent(new Event("scroll"));
      }, STORY_TOP);
    await place();
    const until = Date.now() + 60_000;
    while (!(await page.$(".sty-stage [data-live]"))) {
      if (Date.now() > until) throw new Error(`${route}: the scene never went live`);
      await place();
      await page.waitForTimeout(500);
    }
    await page.waitForLoadState("networkidle");
    // Settled: two frames in a row the same (a model or a print still arriving would differ).
    let last = null;
    for (let i = 0; i < 20; i++) {
      await page.waitForTimeout(600);
      const shot = await page.screenshot();
      if (last && shot.equals(last)) break;
      last = shot;
    }
    const box = await page.evaluate(() => {
      const r = document.querySelector(".sty-stage [data-live]").getBoundingClientRect();
      return { top: r.top, width: r.width, height: r.height, story: document.querySelector(".sty").getBoundingClientRect().top };
    });
    if (Math.round(box.width) !== copy.screen.width) throw new Error(`${route}: the stage is ${box.width} px wide`);
    if (Math.abs(box.story - STORY_TOP) > 1) throw new Error(`${route}: the story moved (its top is at ${box.story} px)`);
    // The canvas alone, on nothing.
    await page.addStyleTag({
      content: `html, body, body * { background: transparent !important; box-shadow: none !important; }
        body * { visibility: hidden !important; }
        .sty-stage [data-live] canvas:not(.mdl-still__canvas) { visibility: visible !important; }`,
    });
    await page.waitForTimeout(300);
    // The whole screen, then the rows about the stage's middle in device pixels: a clip would round the stage's
    // fractional top and height (455.75 px) its own way, and the still would sit a pixel off the live canvas.
    const screen = await page.screenshot({ omitBackground: true });
    const top = Math.round(box.top * SCALE + (box.height * SCALE - copy.out.height) / 2);
    return await sharp(screen).extract({ left: 0, top, width: copy.out.width, height: copy.out.height }).png().toBuffer();
  } finally {
    await ctx.close();
  }
}

/** The laptop that opens /projects: its stage is given the still's own size, in a window tall enough for it. */
async function captureDesk(browser, route, theme, copy) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, deviceScaleFactor: SCALE, isMobile: true, hasTouch: true, colorScheme: theme });
  await ctx.addInitScript((t) => localStorage.setItem("lokeshwebsite-theme", t), theme);
  const page = await ctx.newPage();
  try {
    await page.goto(base + route, { waitUntil: "load" });
    await page.addStyleTag({ content: `.lp-pin { height: auto !important; grid-template-rows: auto ${copy.out.height / SCALE}px !important; }` });
    const until = Date.now() + 60_000;
    while (!(await page.$(".lp-stage[data-live]"))) {
      if (Date.now() > until) throw new Error(`${route}: the laptop never went live`);
      await page.evaluate(() => dispatchEvent(new Event("scroll")));
      await page.waitForTimeout(500);
    }
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(3000);
    const box = await page.evaluate(() => {
      const r = document.querySelector(".lp-stage").getBoundingClientRect();
      return { top: r.top, width: r.width, height: r.height };
    });
    if (box.width !== copy.out.width / SCALE || box.height !== copy.out.height / SCALE) throw new Error(`${route}: the stage is ${box.width} by ${box.height} px`);
    await page.addStyleTag({
      content: `html, body, body * { background: transparent !important; box-shadow: none !important; }
        body * { visibility: hidden !important; }
        .lp-stage canvas:not(.mdl-still__canvas) { visibility: visible !important; }`,
    });
    await page.waitForTimeout(300);
    const screen = await page.screenshot({ omitBackground: true });
    return await sharp(screen).extract({ left: 0, top: Math.round(box.top * SCALE), width: copy.out.width, height: copy.out.height }).png().toBuffer();
  } finally {
    await ctx.close();
  }
}
