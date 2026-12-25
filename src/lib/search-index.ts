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
  { id: "p-coursework", title: "Coursework", group: "Pages", href: "/coursework", hint: `${coursesCompleted} courses and their documents`, keywords: "classes gpa skills degree education northeastern" },
  { id: "p-fbc", title: "Consulting: the FBC case study", group: "Pages", href: "/fbc", hint: "Rifflect expansion strategy", keywords: "family business consulting club rifflect technology consultant project manager" },
  { id: "p-greece", title: "Greece 2026", group: "Pages", href: "/greece-2026", hint: "Study abroad in Athens, with the flight map", keywords: "athens acg study abroad flights travel trip photos pictures" },
  { id: "p-places", title: "Places worth the trip", group: "Pages", href: "/greece-2026#places", hint: "Athens, Santorini, Crete and Rome, each on a map", keywords: "greece chania acropolis lycabettus colosseum vatican photos" },
  { id: "p-parthenon", title: "The Parthenon, block by block", group: "Pages", href: "/greece-2026#parthenon", hint: "The temple as a model, and what happened to it", keywords: "greece athens acropolis 3d" },
  { id: "p-work", title: "Work and experience", group: "Pages", href: "/#work", keywords: "verisk co-op experience jobs referee" },
  { id: "p-field", title: "Off the field", group: "Pages", href: "/#off-the-field", hint: "Soccer referee, youth basketball coach, varsity tennis", keywords: "football sports coaching refereeing court" },
  { id: "p-contact", title: "Contact", group: "Pages", href: "/#contact", keywords: "email reach hire" },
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
  { id: "a-coop", title: "Play: how I landed the Verisk co-op", group: "Actions", action: "play-coop-intro", hint: `From ${DOTS.total} co-op applications to one yes`, keywords: "intro animation story watch replay internship offer" },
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

/** Every query word must appear; titles that start with the query rank first. */
export function searchItems(query: string, items: readonly SearchItem[] = SEARCH_ITEMS): SearchItem[] {
  const q = plain(query).trim();
  if (!q) return items.filter((i) => i.group !== "Documents" && i.group !== "Courses").slice(0, 14);
  const words = q.split(/\s+/);
  const scored: { item: SearchItem; score: number }[] = [];
  for (const item of items) {
    const title = plain(item.title);
    const hay = plain(`${item.title} ${item.hint ?? ""} ${item.keywords ?? ""} ${item.group}`);
    if (!words.every((w) => hay.includes(w))) continue;
    let score = 0;
    if (title.startsWith(q)) score += 6;
    if (title.includes(q)) score += 3;
    for (const w of words) if (title.includes(w)) score += 1;
    scored.push({ item, score });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, 30).map((s) => s.item);
}
