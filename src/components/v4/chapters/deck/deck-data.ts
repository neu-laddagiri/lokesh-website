import { CFPB_WINDOW } from "@/lib/project-figures";
import { CASE_ENTRIES, CASE_FILTERS, type CaseEntry, type CaseKind } from "@/lib/project-cases";
import { projects } from "@/lib/projects";
import { RATE_SHIFTS, REFEREE } from "@/lib/lab/findings";
import { cs3200 } from "@/lib/courses/cs3200";
import { ds3000 } from "@/lib/courses/ds3000";
import { classProject, courseOf, termLabel } from "@/lib/course-projects";

/**
 * What the deck shows, derived from the site's data so nothing here can drift
 * from /projects. Class projects (src/lib/course-projects.ts) print from their course files. The HTML list uses each entry's own title and stat word for
 * word. The printed cards carry the project's name (projects.ts, or the
 * course page for the two course studies), a course or team kicker, and the
 * entry's stat with a short unit. The two apps have no stat in
 * project-cases.ts, so their cards print the word APP and what the app is
 * for, never a number.
 */

export type FilterId = "all" | CaseKind;

/** Card face text, in the shape paintProjectCard takes. */
export type CardPrint = { kicker: string; title: string; value: string; unit: string };

/** How long the card's big value runs, in digits: a capital is wider than a figure (flat-card.css sizes it by this). */
export const printLength = (value: string) => [...value].reduce((n, c) => n + (/[A-Z]/.test(c) ? 1.18 : 1), 0);

export type DeckEntry = {
  entry: CaseEntry;
  print: CardPrint;
  /** "n = 35,000 complaints", or null for the apps. */
  stat: string | null;
  /** What a click opens, in words, for the hover note. */
  opens: "case" | "course page";
};

const WORDS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty",
];

/** 7 -> "seven"; numbers past twenty stay digits. */
export function numberWord(n: number) {
  return WORDS[n] ?? String(n);
}

export function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const name = (id: string) => {
  const p = projects.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown project ${id}`);
  return p.name;
};

/**
 * Printed fields other than the value. Units are the entry's unit, cut to fit
 * a 6.3 cm card (the full unit is in the list and the hover note).
 */
const PRINTED: Record<string, { kicker: string; title: string; unit: string; value?: string }> = {
  "banking-fraud": {
    kicker: `DS 2500 / ${numberWord(CFPB_WINDOW.banks).toUpperCase()} BANKS`,
    title: name("banking-fraud"),
    unit: "COMPLAINTS",
  },
  referee: {
    kicker: `DS 3000 / ${REFEREE.season.split(" ")[0]} SEASON`,
    title: ds3000.featured.title,
    unit: "PREMIER LEAGUE MATCHES",
  },
  rifflect: { kicker: "FBC / NINE-PERSON TEAM", title: name("rifflect"), unit: "NEW ENGLAND SCHOOLS" },
  "rate-shifts": {
    kicker: `CS 3200 / ${numberWord(RATE_SHIFTS.funds).toUpperCase()} FUNDS`,
    title: cs3200.featured.title,
    unit: "FUND HOLDINGS",
  },
  "sec-football": { kicker: "MGSC 2301 / 2020 TO 2024", title: name("sec-football"), unit: "PROGRAM-SEASONS" },
  "shms-rollout": { kicker: "MG 4057 / WRITTEN PROJECT", title: name("shms-rollout"), unit: "WORKING DAYS" },
  cardedge: { kicker: "SOLO BUILD / NEXT.JS 16", title: name("cardedge"), value: "APP", unit: "POKER AND BLACKJACK" },
  "ig-wrapped": { kicker: "SOLO BUILD / NEXT.JS 16", title: name("ig-wrapped"), value: "APP", unit: "INSTAGRAM EXPORTS" },
  "nfl-salary": { kicker: "DATA CLUB / MIDWAY CHECK", title: name("nfl-salary"), unit: "GAMES, ABOUT" },
  portfolio: { kicker: "SOLO BUILD / NEXT.JS 16", title: name("portfolio"), unit: "DOCUMENTS PUBLISHED" },
};

/** A class project's card: its course and term as the kicker, its own title, and its stat's unit or its badge. */
function classPrint(e: CaseEntry) {
  const p = classProject(e.id);
  if (!p) return null;
  const c = courseOf(p);
  return {
    kicker: `${c.code} / ${termLabel(c.term)}`.toUpperCase(),
    title: c.featured.title,
    unit: (e.stat?.unit ?? c.featured.badge).toUpperCase(),
    value: e.stat ? undefined : "CLASS",
  };
}

function statText(e: CaseEntry) {
  if (!e.stat) return null;
  return `${e.stat.prefix ?? ""}${e.stat.value.toLocaleString("en-US")}${e.stat.suffix ?? ""} ${e.stat.unit}`;
}

export const DECK: readonly DeckEntry[] = CASE_ENTRIES.map((entry) => {
  const p = PRINTED[entry.id] ?? classPrint(entry);
  if (!p) throw new Error(`No card print for ${entry.id}`);
  const value = entry.stat ? `${entry.stat.value.toLocaleString("en-US")}${entry.stat.suffix ?? ""}` : (p.value ?? "");
  return {
    entry,
    print: { kicker: p.kicker, title: p.title, value, unit: p.unit },
    stat: statText(entry),
    opens: entry.href.startsWith("/projects/") ? "case" : "course page",
  };
});

export const FILTERS = CASE_FILTERS;

export function matches(filter: FilterId, e: CaseEntry) {
  return filter === "all" || e.kind === filter;
}

export function countOf(filter: FilterId) {
  return DECK.filter((d) => matches(filter, d.entry)).length;
}

export const KIND_COUNT = {
  analysis: countOf("analysis"),
  consulting: countOf("consulting"),
  research: countOf("research"),
  apps: countOf("apps"),
} as const;

export const WITH_STAT = DECK.filter((d) => d.stat !== null).length;
