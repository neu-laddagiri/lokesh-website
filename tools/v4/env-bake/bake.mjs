/**
 * Bakes the desk's studio environment to public/v4/env/desk-env.bin.
 *
 *   node tools/v4/env-bake/bake.mjs [path/to/playwright-core]
 *
 * Serves bake.html and the repo's own three.js build on a local port, opens it
 * in Edge on the real GPU, and writes what the page reads back: the 32, 16 and
 * 8 px mip levels of three's PMREM of the four Lightformers, 6 faces each, as
 * RGBA half floats (level-major, then face). See baked-env.ts for the loader.
 * Needs playwright-core (not a dependency of the site).
 */
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../../..");
const require = createRequire(import.meta.url);
const { chromium } = require(process.argv[2] ?? "playwright-core");

const server = createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  let file;
  if (url.pathname === "/") file = join(here, "bake.html");
  else if (url.pathname.startsWith("/three/")) file = join(repo, "node_modules/three/build", url.pathname.slice(7));
  else return res.writeHead(404).end();
  try {
    const body = readFileSync(file);
    res.writeHead(200, { "content-type": file.endsWith(".html") ? "text/html" : "text/javascript" }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((ok) => server.listen(0, ok));
const port = server.address().port;

const browser = await chromium.launch({ channel: "msedge", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
page.on("pageerror", (e) => console.error("page error:", e.message));
await page.goto(`http://localhost:${port}/`);
await page.waitForFunction(() => window.__bake, null, { timeout: 30000 });
const bake = await page.evaluate(() => window.__bake);
await browser.close();
server.close();

const out = join(repo, "public/v4/env/desk-env.bin");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, Buffer.from(bake.base64, "base64"));
console.log(`PMREM levels ${bake.levels}, kept ${bake.sizes.join("/")} px, ${bake.halfs} halfs, max ${bake.max.toFixed(3)} -> ${out}`);
