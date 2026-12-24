// Pictures of the documents' own pages, for the Documents section of the course pages (src/components/course):
//   public/v5/docs/<file>-<page>.webp    one per page shown
//   src/components/course/doc-pages.ts   which pages each document shows, their sizes and the document's page count
//
//   node --import ./scripts/register-alias.mjs tools/v5/doc-pages.mjs [contact sheet.jpg]
//
// Every PDF I submitted shows its first page, or the pages PAGES names. Needs poppler (pdftoppm, pdfinfo and pdftotext
// on the path). Rerun it when a document or a course's list of documents changes.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { courses } from "../../src/lib/courses/index.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const out = join(root, "public/v5/docs");

/**
 * The pages shown, where the first page alone says little: a single document shows four of its pages, two or three
 * share the row. An empty list shows none.
 */
const PAGES = {
  "acct1201-financial-report.pdf": [1, 10, 11],
  "acct1201-deliverable-2.pdf": [],
  "ds2500-banking-fraud-final-report.pdf": [6, 7],
  "ds2500-banking-fraud-presentation.pdf": [1, 5],
  "ds3000-referee-final-report.pdf": [1, 4, 5, 6],
  // Its cover is page 8: the outline comes first in the file.
  "GBST Tourism Group.pdf": [8],
  "Tourism Presentation.pdf": [1, 2, 3],
  "intb1203-costco-chile-final-paper.pdf": [28, 33],
  "math1231-tshirt-sales-campaign.pdf": [1, 6, 15, 20],
  // Not its cover, which has a student number on it.
  "mg4057-shms-final-report.pdf": [6, 9, 15, 18],
  "mgsc2301-sec-regression-project.pdf": [1, 13, 17, 18],
  "mktg2201-marketing-strategy-defense-script.pdf": [],
};
/** Drawn wider than a column of the row: a poster alone on its page. */
const WIDE = new Set(["cs3200-hw2-gene-disease-poster.pdf"]);
/** What must not be readable on a page shown here: addresses, phone and student numbers, and words the site never uses. */
const PRIVATE = /@[a-z0-9.-]+\.[a-z]{2,}|\bNUID\b|student (id|number)|\(\d{3}\) ?\d{3}-\d{4}|\b(AI|A\.I\.|ChatGPT|GPT|generative|LLM|Claude|Gemini|Copilot)\b/i;

const run = (cmd, args) => execFileSync(cmd, args, { encoding: "utf8" });
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "doc-pages-"));

const shown = {};
const pictures = [];
let bytes = 0;
for (const course of Object.values(courses)) {
  for (const d of course.deliverables) {
    const file = decodeURIComponent(d.href.replace(/^\/documents\//, ""));
    if (d.authorship !== "mine" || !d.href.startsWith("/documents/") || !file.endsWith(".pdf") || file.includes("resume")) continue;
    const pdf = join(root, "public/documents", file);
    const pages = Number(run("pdfinfo", [pdf]).match(/^Pages:\s+(\d+)/m)[1]);
    const sheets = [];
    for (const n of PAGES[file] ?? [1]) {
      const at = ["-f", String(n), "-l", String(n)];
      const hit = run("pdftotext", [...at, pdf, "-"]).match(PRIVATE);
      if (hit) throw new Error(`${file} page ${n} says "${hit[0]}": show another page`);
      const width = WIDE.has(file) ? 1120 : 560;
      const name = `${file.replace(/\.pdf$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${n}`;
      run("pdftoppm", [...at, "-scale-to-x", String(width * 2), "-scale-to-y", "-1", "-png", pdf, join(tmp, name)]);
      const png = join(tmp, readdirSync(tmp).find((f) => f.startsWith(`${name}-`) || f === `${name}.png`));
      const to = join(out, `${name}.webp`);
      const { height } = await sharp(png).resize(width).webp({ quality: 78, effort: 6, smartSubsample: true }).toFile(to);
      rmSync(png);
      bytes += statSync(to).size;
      sheets.push({ n, src: `/v5/docs/${name}.webp`, w: width, h: height });
      pictures.push(to);
    }
    if (sheets.length) shown[d.href] = { pages, sheets };
  }
}
rmSync(tmp, { recursive: true, force: true });

writeFileSync(
  join(root, "src/components/course/doc-pages.ts"),
  `/** One page of a document, as a picture. */
export type DocPage = { n: number; src: string; w: number; h: number };

/** The pages each document shows on its course page, by the document's address. Made by tools/v5/doc-pages.mjs. */
export const DOC_PAGES: Readonly<Record<string, { pages: number; sheets: readonly DocPage[] }>> = {
${Object.entries(shown)
  .map(([href, d]) => `  ${JSON.stringify(href)}: {\n    pages: ${d.pages},\n    sheets: [\n${d.sheets.map((s) => `      { n: ${s.n}, src: ${JSON.stringify(s.src)}, w: ${s.w}, h: ${s.h} },`).join("\n")}\n    ],\n  },`)
  .join("\n")}
};
`,
);
console.log(`${pictures.length} pages of ${Object.keys(shown).length} documents, ${(bytes / 1024).toFixed(0)} KB`);

if (process.argv[2]) {
  const W = 260;
  const cells = await Promise.all(pictures.map((p) => sharp(p).resize(W, 340, { fit: "contain", background: "#888" }).toBuffer()));
  await sharp({ create: { width: 7 * (W + 8), height: Math.ceil(cells.length / 7) * 348, channels: 3, background: "#888" } })
    .composite(cells.map((input, i) => ({ input, left: (i % 7) * (W + 8), top: Math.floor(i / 7) * 348 })))
    .jpeg({ quality: 82 })
    .toFile(process.argv[2]);
}
