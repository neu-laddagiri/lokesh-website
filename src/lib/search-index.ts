import { DOTS } from "@/lib/coop";
import { academicSemesters } from "@/lib/coursework-archive";
import { COURSE_ROWS } from "@/lib/lab/course-rows";
import { PROFILE_LINKS } from "@/lib/profile-links";
import { projects } from "@/lib/projects";
import { EMAIL, coursesCompleted } from "@/lib/site-facts";

export type SearchGroup = "Pages" | "Projects" | "Courses" | "Documents" | "Elsewhere" | "Actions";

export type SearchItem = {
  id: string;
  title: string;
  group: SearchGroup;
  /** Shown under the title, and searched. */
  hint?: string;
  href?: string;
  external?: boolean;
  action?: "copy-email" | "toggle-theme" | "toggle-skim" | "play-coop-intro";
  keywords?: string;
};

const pages: SearchItem[] = [
  { id: "p-home", title: "Home", group: "Pages", href: "/", hint: "The desk: projects, studies, courses, contact", keywords: "spotify krillion laptop music listening about" },
  { id: "p-projects", title: "Projects", group: "Pages", href: "/projects", hint: "Every project, with reports" },
  { id: "p-coursework", title: "Coursework", group: "Pages", href: "/coursework", hint: `${coursesCompleted} courses and their documents`, keywords: "classes syllabus syllabi gpa transcript skills degree major education northeastern data science business administration" },
  { id: "p-fbc", title: "Consulting: the FBC case study", group: "Pages", href: "/fbc", hint: "Rifflect expansion strategy", keywords: "family business consulting club rifflect technology consultant project manager" },
  { id: "p-greece", title: "Greece 2026", group: "Pages", href: "/greece-2026", hint: "Study abroad in Athens, with the flight map", keywords: "athens acg study abroad flights travel trip photos pictures" },
  { id: "p-places", title: "Places worth the trip", group: "Pages", href: "/greece-2026#places", hint: "Athens, Santorini, Crete and Rome, each on a map", keywords: "greece chania acropolis lycabettus colosseum vatican photos" },
  { id: "p-parthenon", title: "The Parthenon, block by block", group: "Pages", href: "/greece-2026#parthenon", hint: "The temple as a model, and what happened to it", keywords: "greece athens acropolis 3d" },
  { id: "p-work", title: "Work and experience", group: "Pages", href: "/#work", keywords: "verisk co-op experience jobs referee" },
  { id: "p-field", title: "Off the field", group: "Pages", href: "/#off-the-field", hint: "Soccer referee, youth basketball coach, varsity tennis", keywords: "football sports coaching refereeing court" },
  { id: "p-contact", title: "Contact", group: "Pages", href: "/#contact", keywords: "email reach hire message phone" },
];

/**
 * The projects in projects.ts, each to its page. The palette adds every other project (the class projects) when it
 * opens, from /api/search-projects; these stay as the fallback, under the same ids.
 */
const projectItems: SearchItem[] = projects.map((p) => ({
  id: `pr-${p.id}`,
  title: p.name,
  group: "Projects",
  hint: p.premise,
  href: `/projects/${p.id}`,
  keywords: `${p.role} ${p.period} ${p.stack.join(" ")}`,
}));

/** The index with `more` added, an item of `more` taking the place of one with the same id. */
export function withItems(more: readonly SearchItem[]): readonly SearchItem[] {
  if (!more.length) return SEARCH_ITEMS;
  const ids = new Set(more.map((m) => m.id));
  const kept = SEARCH_ITEMS.filter((i) => !ids.has(i.id));
  const at = kept.findIndex((i) => i.group === "Courses");
  return at < 0 ? [...kept, ...more] : [...kept.slice(0, at), ...more, ...kept.slice(at)];
}

const courseItems: SearchItem[] = academicSemesters.flatMap((term) =>
  term.courses.map((c) => ({
    id: `c-${c.code}`,
    title: `${c.code}: ${c.title}`,
    group: "Courses" as const,
    hint: `${term.label}${COURSE_ROWS[c.code]?.made ? `. ${COURSE_ROWS[c.code].made}` : ""}`,
    href: c.href,
    keywords: c.skills.join(" "),
  })),
);

const seen = new Set<string>();
const documentItems: SearchItem[] = [];
for (const [code, row] of Object.entries(COURSE_ROWS)) {
  for (const doc of row.docs) {
    if (seen.has(doc.href)) continue;
    seen.add(doc.href);
    documentItems.push({
      id: `d-${doc.href}`,
      title: `${code} ${doc.label.toLowerCase()} (PDF)`,
      group: "Documents",
      hint: row.made,
      href: doc.href,
      external: true,
    });
  }
}
for (const p of projects) {
  for (const link of p.links) {
    if (!link.href.endsWith(".pdf") || seen.has(link.href)) continue;
    seen.add(link.href);
    documentItems.push({
      id: `d-${link.href}`,
      title: `${p.name}: ${link.label.toLowerCase()} (PDF)`,
      group: "Documents",
      href: link.href,
      external: true,
    });
  }
}

const elsewhere: SearchItem[] = [
  { id: "e-resume", title: "Resume (PDF)", group: "Elsewhere", href: PROFILE_LINKS.resume, external: true, keywords: "cv" },
  { id: "e-linkedin", title: "LinkedIn", group: "Elsewhere", href: PROFILE_LINKS.linkedin, external: true },
  { id: "e-github", title: "GitHub", group: "Elsewhere", href: PROFILE_LINKS.github, external: true, keywords: "code repositories" },
  { id: "e-instagram", title: "Instagram", group: "Elsewhere", href: PROFILE_LINKS.instagram, external: true, keywords: "photos" },
  { id: "e-email", title: "Email me", group: "Elsewhere", href: `mailto:${EMAIL}`, hint: EMAIL, external: true },
];

const actions: SearchItem[] = [
  { id: "a-copy", title: "Copy my email address", group: "Actions", action: "copy-email", hint: EMAIL },
  { id: "a-theme", title: "Switch light or dark theme", group: "Actions", action: "toggle-theme", keywords: "dark mode light mode" },
  { id: "a-skim", title: "Skim the home page in 30 seconds", group: "Actions", action: "toggle-skim", hint: "Headlines and numbers only", keywords: "tldr summary quick recruiter" },
  { id: "a-coop", title: "Play: how I landed the Verisk co-op", group: "Actions", action: "play-coop-intro", hint: `From ${DOTS.total} co-op applications to one yes`, keywords: "intro video film animation story watch replay internship offer" },
];

export const SEARCH_ITEMS: readonly SearchItem[] = [
  ...pages,
  ...projectItems,
  ...courseItems,
  ...documentItems,
  ...elsewhere,
  ...actions,
];

/** How words are compared, so "coop" finds the co-op, and "ds3000" and "DS-3000" find DS 3000. */
const plain = (s: string) =>
  s
    .toLowerCase()
    .replace(/['\u2019]/g, "")
    .replace(/\bco[- ]op/g, "coop")
    .replace(/-/g, " ")
    .replace(/\b([a-z]{2,4}) ?(\d{4})\b/g, "$1 $2");

/** Everyday words, and what the site calls the same thing. */
const ALSO: Record<string, readonly string[]> = {
  ai: ["artificial intelligence"],
  ml: ["machine learning"],
  stats: ["statistics"],
  grade: ["gpa"],
  grades: ["gpa"],
  spreadsheet: ["excel", "workbook"],
  spreadsheets: ["excel", "workbook"],
  internship: ["coop", "verisk"],
  internships: ["coop", "verisk"],
  job: ["coop", "experience"],
  jobs: ["coop", "experience"],
  college: ["northeastern"],
  school: ["northeastern"],
  university: ["northeastern"],
  cv: ["resume"],
};

/** Words around what someone is looking for ("phone number", "contact info", "his resume"). */
const AROUND = new Set("a about an and find for his in info information lokesh me my number of on or page pages show site the to vs website with your".split(" "));

/** The words of a query that say something; all of them, if none does. */
function wordsOf(q: string) {
  const words = q.split(/\s+/);
  const telling = words.filter((w) => !AROUND.has(w));
  return telling.length ? telling : words;
}

/** Whether a text has the word, or another word for it. One or two letters have to stand alone: "ai" is not in "campaign". */
function has(hay: string, word: string) {
  const at = (w: string) => (w.length > 2 ? hay.includes(w) : new RegExp(`\\b${w}\\b`).test(hay));
  return at(word) || Boolean(ALSO[word]?.some(at));
}

/** Every query word must appear; titles that start with the query rank first. */
export function searchItems(query: string, items: readonly SearchItem[] = SEARCH_ITEMS): SearchItem[] {
  const q = plain(query).trim();
  if (!q) return items.filter((i) => i.group !== "Documents" && i.group !== "Courses").slice(0, 14);
  const words = wordsOf(q);
  const scored: { item: SearchItem; score: number }[] = [];
  for (const item of items) {
    const title = plain(item.title);
    const hay = plain(`${item.title} ${item.hint ?? ""} ${item.keywords ?? ""} ${item.group}`);
    if (!words.every((w) => has(hay, w))) continue;
    let score = 0;
    if (title.startsWith(q)) score += 6;
    if (title.includes(q)) score += 3;
    // A whole word counts for more than a part of one ("cv" is not CVP analysis).
    const whole = new Set(hay.split(/[^a-z0-9]+/));
    for (const w of words) score += (title.includes(w) ? 1 : 0) + (whole.has(w) ? 1 : 0);
    scored.push({ item, score });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, 30).map((s) => s.item);
}

/** Letters to add, drop, change or swap to get from one word to another; anything past `most` counts as too far. */
function slips(a: string, b: string, most: number) {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let before: number[] = [];
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    if (Math.min(...next) > most) return most + 1;
    before = row;
    row = next;
  }
  return row[b.length];
}

/**
 * For a query that finds nothing: the same query with its misspelled words put right ("refree" is referee), or null where
 * nothing the site has is close. A word still being typed is held against the start of the longer one. Codes and numbers
 * are never guessed at.
 */
export function nearestQuery(query: string, items: readonly SearchItem[] = SEARCH_ITEMS): string | null {
  const texts = items.map((i) => plain(`${i.title} ${i.hint ?? ""} ${i.keywords ?? ""} ${i.group}`));
  const known = new Set(texts.flatMap((t) => t.split(/[^a-z]+/)).filter((w) => w.length > 3));
  const right: string[] = [];
  for (const word of wordsOf(plain(query).trim())) {
    if (texts.some((t) => has(t, word))) {
      right.push(word);
      continue;
    }
    const most = word.length > 6 ? 2 : word.length > 3 ? 1 : 0;
    if (!most || /\d/.test(word)) return null;
    let best: string | null = null;
    let least = most + 1;
    for (const w of known) {
      // The first letter is seldom the wrong one, but it can have changed places with the second.
      if (w[0] !== word[0] && (w[0] !== word[1] || w[1] !== word[0])) continue;
      if (w.length < word.length - 1) continue;
      const n = Math.min(slips(word, w, most), w.length > word.length ? slips(word, w.slice(0, word.length), most) + 0.5 : most + 1);
      if (n < least) [best, least] = [w, n];
    }
    if (!best) return null;
    right.push(best);
  }
  const q = right.join(" ");
  return searchItems(q, items).length ? q : null;
}
