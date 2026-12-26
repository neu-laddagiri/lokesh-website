import type { CourseSlug } from "@/lib/course-colors";
import type { CourseData, FeaturedProject } from "@/lib/course-schema";
import { academicSemesters } from "@/lib/coursework-archive";
import { courses, type MigratedSlug } from "@/lib/courses";
import { courseTeams } from "@/lib/teams";

/**
 * Every class final project is a project: it has its own page under /projects, and its course page shows a short
 * version with a link to it. A class project's words and numbers live in its course file (src/lib/courses), and
 * everything here is read from there, so the course page and the project page can't disagree.
 *
 * Three class projects were projects before this file existed and keep their own entries in projects.ts and
 * project-cases.ts: DS 2500 (banking-fraud), MG 4057 (shms-rollout) and MGSC 2301 (sec-football). FINA 2201's
 * featured item is a semester's toolkit, not a project, so it stays on its course page.
 */

export type ClassProjectKind = "analysis" | "consulting" | "apps" | "research";

export type ClassProject = {
  /** The project's route: /projects/<id>. */
  id: string;
  slug: MigratedSlug;
  kind: ClassProjectKind;
  /**
   * The index title, when the course's own heading (its action title, then its headline) does not read as one. Only
   * the course's own words.
   */
  title?: string;
  /** Which of the course's key numbers is the entry's stat (a sample size), if one is. */
  stat?: number;
  /** The project's own documents, as the course's deliverable ids, where its featured links don't list them. */
  docs?: readonly string[];
  /**
   * Done alone, though the course has a team on file for other work (MKTG 2201's team is the marketing simulation's;
   * Spotify Match was his own final exam presentation).
   */
  solo?: boolean;
};

export const CLASS_PROJECTS: readonly ClassProject[] = [
  { id: "costco-chile", slug: "intb1203", kind: "consulting", title: "A market entry plan for Costco in Chile", docs: ["final-paper", "presentation"] },
  { id: "rate-shifts", slug: "cs3200", kind: "analysis" },
  { id: "referee", slug: "ds3000", kind: "analysis" },
  { id: "vibe-check", slug: "ds3500", kind: "apps", stat: 0 },
  { id: "spotify-match", slug: "mktg2201", kind: "consulting", title: "Spotify Match: a music-based dating feature, pitched in class", solo: true },
  { id: "seoul-nyc-tourism", slug: "gbst1012", kind: "research", title: "Comparing tourism in Seoul and New York City" },
  { id: "more-than-a-game", slug: "engw1111", kind: "research", title: "More Than a Game: how sports spaces shape Boston" },
  { id: "tesla-vs-ford", slug: "acct1201", kind: "analysis" },
  { id: "malaysia-poster", slug: "econ1115", kind: "analysis", title: "Malaysia: savings, investment and capital flows, 2000 to 2026" },
  { id: "honors-storymap", slug: "honr1102", kind: "research" },
  { id: "tshirt-campaign", slug: "math1231", kind: "analysis", stat: 3 },
];

/** A course's project page, for the course page's link: class projects, plus the three older ones. */
export const PROJECT_FOR_COURSE: Partial<Record<CourseSlug, string>> = {
  ...Object.fromEntries(CLASS_PROJECTS.map((p) => [p.slug, p.id])),
  ds2500: "banking-fraud",
  mg4057: "shms-rollout",
  mgsc2301: "sec-football",
};

export const classProject = (id: string) => CLASS_PROJECTS.find((p) => p.id === id);

export function courseOf(p: ClassProject): CourseData & { featured: FeaturedProject } {
  const c = courses[p.slug] as CourseData;
  if (!c.featured) throw new Error(`${p.slug} has no featured project for ${p.id}`);
  return c as CourseData & { featured: FeaturedProject };
}

/** The heading the course page gives the project, which the project page keeps. */
export const headingOf = (f: FeaturedProject) => f.actionTitle ?? f.headline ?? f.title;

/** The team a class project was done with: the course's team on file, unless the project was his alone. */
export function projectTeam(p: ClassProject) {
  return p.solo ? undefined : courseTeams[p.slug];
}

/** People on the team, Lokesh included; 1 for solo work. */
export function teamSize(p: ClassProject) {
  const team = projectTeam(p);
  return team ? team.members.length + 1 : 1;
}

const WORDS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
export const teamWords = (n: number) => (n <= 1 ? "solo" : `${WORDS[n] ?? n}-person team`);

/**
 * The first sentence or two of a paragraph, kept whole, up to about `max` characters. A sentence ends at . ! or ?
 * followed by a space and a capital, digit or opening quote, so "U.S. firm" stays in one piece.
 */
export function lead(text: string, max = 260) {
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z0-9"\u201C(])/);
  let out = "";
  for (const s of sentences) {
    if (out && `${out} ${s}`.length > max) break;
    out = out ? `${out} ${s}` : s;
  }
  return out.trim();
}

export const termLabel = (term: string) => academicSemesters.find((s) => s.id === term)?.label ?? term;

/** The badge as a phrase in a sentence: "Team Project" reads "team project"; a bare "Featured project" is a class project. */
export const badgePhrase = (badge: string) => (/^featured project$/i.test(badge) ? "class project" : badge.toLowerCase());

export type ProjectDoc = { label: string; href: string };

/**
 * A class project's own documents and links: what its featured section links to (a course can publish other work,
 * like CS 3200's homework poster, that is not the project). `title` labels them by the deliverable's title, for a list.
 */
export function projectDocs(p: ClassProject, by: "link" | "title" = "link"): ProjectDoc[] {
  const c = courseOf(p);
  const byId = new Map(c.deliverables.map((d) => [d.id, d]));
  if (p.docs) {
    return p.docs.flatMap((id) => {
      const d = byId.get(id);
      return d ? [{ label: d.title, href: d.href }] : [];
    });
  }
  return (c.featured.links ?? []).flatMap((l) => {
    if (l.deliverable) {
      const d = byId.get(l.deliverable);
      return d ? [{ label: by === "title" ? d.title : l.label, href: d.href }] : [];
    }
    return l.href ? [{ label: l.label, href: l.href }] : [];
  });
}
