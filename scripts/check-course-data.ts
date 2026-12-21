/**
 * Validates the course data files in src/lib/courses.
 *
 * Run it with:   npm run check:courses
 * which is:      node --import ./scripts/register-alias.mjs scripts/check-course-data.ts
 *                (plus a flag that silences the missing "type" notice)
 *
 * Node strips the types itself and the register file teaches it the "@/"
 * alias, so there is no extra dependency. The checks:
 *   1. every "href" and "src" that points at this site exists in public/
 *   2. every team and instructor reference resolves
 *   3. no string, and no key, contains an em dash
 * plus the cross-references a template relies on: ids resolve, identity matches
 * the archive card, byte sizes and page counts match the real files.
 *
 * Exit code 1 if anything fails, so it can gate a commit or a CI step.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { courseColors } from "@/lib/course-colors";
import { courseLinks, type CourseLinkInfo } from "@/lib/course-links";
import { academicSemesters } from "@/lib/coursework-archive";
import type { CourseData } from "@/lib/course-schema";
import { courses } from "@/lib/courses/index";
import { courseTeams } from "@/lib/teams";

const EM_DASH = "\u2014";
const PUBLIC_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "public");

type Problem = { course: string; where: string; message: string };

const problems: Problem[] = [];
const notes: string[] = [];

function fail(course: string, where: string, message: string) {
  problems.push({ course, where, message });
}

/** Visit every value in a JSON-like tree with its path. */
function walk(
  value: unknown,
  path: string,
  visit: (value: unknown, path: string, key: string | null) => void,
  key: string | null = null,
) {
  visit(value, path, key);
  if (Array.isArray(value)) {
    value.forEach((item, i) => walk(item, `${path}[${i}]`, visit, null));
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      visit(k, `${path}.${k} (key)`, null);
      walk(v, `${path}.${k}`, visit, k);
    }
  }
}

/**
 * The page count of a PDF, when it can be read without a PDF library.
 * Two readings, and the larger wins: the biggest /Count on a page-tree node
 * (the root holds the total), and the number of visible /Type /Page objects
 * (covers files whose root node sits in a compressed object stream).
 */
function pdfPageCount(file: string): number | null {
  const text = readFileSync(file).toString("latin1");
  let best: number | null = null;
  for (const match of text.matchAll(/\/Type\s*\/Pages\b/g)) {
    const from = Math.max(0, (match.index ?? 0) - 300);
    const window = text.slice(from, (match.index ?? 0) + 300);
    const count = /\/Count\s+(\d+)/.exec(window);
    if (count) best = Math.max(best ?? 0, Number(count[1]));
  }
  const pageObjects = [...text.matchAll(/\/Type\s*\/Page(?![A-Za-z])/g)].length;
  if (pageObjects > 0) best = Math.max(best ?? 0, pageObjects);
  return best;
}

function checkPublicPath(course: string, where: string, href: string) {
  if (href.startsWith("https://")) return;
  if (href.startsWith("http://")) {
    fail(course, where, `insecure link ${href}`);
    return;
  }
  if (!href.startsWith("/")) {
    fail(course, where, `not an absolute path or https URL: ${href}`);
    return;
  }
  const clean = decodeURIComponent(href.split(/[?#]/)[0]);
  if (!existsSync(join(PUBLIC_DIR, clean))) {
    fail(course, where, `missing in public/: ${href}`);
  }
}

function checkCourse(slug: string, course: CourseData) {
  const c = slug;

  /* Identity */
  if (course.slug !== slug) fail(c, "slug", `key ${slug} holds slug ${course.slug}`);
  if (!(course.slug in courseColors)) fail(c, "slug", "no entry in course-colors.ts");

  const semester = academicSemesters.find((s) =>
    s.courses.some((entry) => entry.href === `/coursework/${slug}`),
  );
  const entry = semester?.courses.find((e) => e.href === `/coursework/${slug}`);
  if (!semester || !entry) {
    fail(c, "identity", "no archive card in coursework-archive.ts");
  } else {
    if (entry.code !== course.code) {
      fail(c, "code", `"${course.code}" but the archive says "${entry.code}"`);
    }
    if (entry.title !== course.title) {
      fail(c, "title", `"${course.title}" but the archive says "${entry.title}"`);
    }
    if (semester.id !== course.term) {
      fail(c, "term", `"${course.term}" but the archive files it under "${semester.id}"`);
    }
    const expectedInstitution = entry.institution ?? semester.institution;
    if (course.institution && course.institution !== expectedInstitution) {
      fail(c, "institution", `"${course.institution}" but the archive says "${expectedInstitution}"`);
    }
    if ((entry.transferNote ?? null) !== (course.transferNote ?? null)) {
      fail(c, "transferNote", `"${course.transferNote}" but the archive says "${entry.transferNote}"`);
    }
  }

  /* References into existing data */
  const info: CourseLinkInfo | undefined = courseLinks[course.refs.instructors];
  if (!info) {
    fail(c, "refs.instructors", `no entry "${course.refs.instructors}" in course-links.ts`);
  } else if (info.instructors.length === 0) {
    fail(c, "refs.instructors", "entry has no instructors");
  }
  if (course.refs.team) {
    const team = courseTeams[course.refs.team];
    if (!team) fail(c, "refs.team", `no entry "${course.refs.team}" in teams.ts`);
    else if (team.members.length === 0) fail(c, "refs.team", "team has no members");
  }

  /* Ids */
  const deliverableIds = new Set<string>();
  for (const d of course.deliverables) {
    if (deliverableIds.has(d.id)) fail(c, `deliverables.${d.id}`, "duplicate id");
    deliverableIds.add(d.id);
  }
  const workIds = new Map<string, NonNullable<CourseData["work"]>[number]>();
  for (const w of course.work ?? []) {
    if (workIds.has(w.id)) fail(c, `work.${w.id}`, "duplicate id");
    workIds.set(w.id, w);
  }

  /* Deliverable files: existence is covered by the href walk below */
  for (const d of course.deliverables) {
    const where = `deliverables.${d.id}`;
    const file = join(PUBLIC_DIR, decodeURIComponent(d.href.split(/[?#]/)[0]));
    if (!existsSync(file)) continue;
    if (d.sizeBytes !== undefined && statSync(file).size !== d.sizeBytes) {
      fail(c, where, `sizeBytes ${d.sizeBytes} but the file is ${statSync(file).size}`);
    }
    if (d.pages !== undefined && /\.pdf$/i.test(d.href)) {
      const found = pdfPageCount(file);
      if (found === null) notes.push(`${c} ${where}: page count not readable, left unverified`);
      else if (found !== d.pages) fail(c, where, `pages ${d.pages} but the PDF has ${found}`);
    }
  }

  /* Work items */
  for (const w of course.work ?? []) {
    const where = `work.${w.id}`;
    for (const id of w.deliverables ?? []) {
      if (!deliverableIds.has(id)) fail(c, where, `unknown deliverable "${id}"`);
    }
    if (w.parent) {
      const parent = workIds.get(w.parent);
      if (!parent) fail(c, where, `unknown parent "${w.parent}"`);
      else {
        if (parent.parent) fail(c, where, "nested more than one level deep");
        if (w.phase && !(parent.timeline ?? []).includes(w.phase)) {
          fail(c, where, `phase "${w.phase}" is not in the parent's timeline`);
        }
      }
    } else if (w.phase) {
      fail(c, where, "phase without a parent");
    }
  }

  /* Featured project */
  const featured = course.featured;
  if (featured) {
    for (const link of featured.links ?? []) {
      if (link.deliverable && !deliverableIds.has(link.deliverable)) {
        fail(c, `featured.links`, `unknown deliverable "${link.deliverable}"`);
      }
    }
    for (const n of featured.keyNumbers ?? []) {
      if (n.n !== undefined && !(Number.isInteger(n.n) && n.n > 0)) {
        fail(c, `featured.keyNumbers`, `n must be a positive integer, got ${n.n}`);
      }
    }
    const exhibitIds = new Set<string>();
    for (const ex of featured.exhibits ?? []) {
      const where = `featured.exhibits.${ex.id}`;
      if (exhibitIds.has(ex.id)) fail(c, where, "duplicate id");
      exhibitIds.add(ex.id);
      if (!ex.alt.trim()) fail(c, where, "empty alt");
      if (ex.kind === "interval") {
        for (const r of ex.rows) {
          if (!(r.low <= r.estimate && r.estimate <= r.high)) {
            fail(c, where, `"${r.label}" needs low <= estimate <= high`);
          }
        }
      }
      if (ex.kind === "proportion") {
        for (const r of ex.rows) {
          if (!(r.count >= 0 && r.count <= r.of && r.of > 0)) {
            fail(c, where, `"${r.label}" needs 0 <= count <= of`);
          }
        }
      }
      if (ex.kind === "bar" && ex.series.some((s) => !Number.isFinite(s.value))) {
        fail(c, where, "non-finite value");
      }
    }
  }

  /* Embeds and gallery */
  for (const [i, embed] of (course.embeds ?? []).entries()) {
    const where = `embeds[${i}]`;
    if (embed.kind === "pdf") {
      const d = course.deliverables.find((x) => x.id === embed.deliverable);
      if (!d) fail(c, where, `unknown deliverable "${embed.deliverable}"`);
      else if (!/\.pdf$/i.test(d.href)) fail(c, where, `"${d.id}" is not a PDF`);
    } else if (!embed.src.startsWith("https://")) {
      fail(c, where, "embed src must be https");
    }
  }
  for (const [i, image] of (course.gallery ?? []).entries()) {
    if (!image.alt.trim()) fail(c, `gallery[${i}]`, "empty alt");
  }

  /* Course stats that can be derived */
  for (const stat of course.stats ?? []) {
    if (stat.derive === "ownDeliverables") {
      const count = course.deliverables.filter((d) => d.authorship === "mine").length;
      if (String(count) !== stat.value) {
        fail(c, `stats."${stat.label}"`, `says ${stat.value} but ${count} deliverables are Lokesh's`);
      }
    }
  }

  /* The three checks the brief names, over every value in the tree */
  walk(course, c, (value, path, key) => {
    if (typeof value === "string") {
      if (value.includes(EM_DASH)) fail(c, path, "contains an em dash");
      if ((key === "href" || key === "src") && value.length > 0) {
        // Embed and storymap URLs are external; both rules live in checkPublicPath.
        checkPublicPath(c, path, value);
      }
    }
  });
}

const entries = Object.entries(courses) as [string, CourseData][];
for (const [slug, course] of entries) checkCourse(slug, course);

for (const note of notes) console.log(`note: ${note}`);
if (problems.length === 0) {
  console.log(`check-course-data: ${entries.length} courses OK (${entries.map(([s]) => s).join(", ")})`);
} else {
  for (const p of problems) console.error(`${p.course}  ${p.where}: ${p.message}`);
  console.error(`check-course-data: ${problems.length} problem(s)`);
  process.exit(1);
}
