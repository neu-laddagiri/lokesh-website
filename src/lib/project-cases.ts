import { CFPB, RATE_SHIFTS, REFEREE, RIFFLECT, SEC, signed } from "@/lib/lab/findings";
import { SEC_FIT, SHMS_RISKS, SHMS_TOTAL, CFPB_WINDOW, RIFFLECT_TESTS } from "@/lib/project-figures";
import { projects, type Project } from "@/lib/projects";
import { coursesCompleted, documentsPublished, termsCompleted } from "@/lib/site-facts";
import { courseTeams, rifflectTeam, type ProjectTeam } from "@/lib/teams";
import { CLASS_PROJECTS, badgePhrase, courseOf, headingOf, lead, projectDocs, teamSize, teamWords, termLabel } from "@/lib/course-projects";

/**
 * The /projects index and the /projects/[id] case pages, in one place, so an
 * entry's title on the index is the same words as the heading it morphs into.
 *
 * Titles state what the work found or what was built, from the sources
 * named in src/lib/project-figures.ts and src/lib/lab/findings.ts. Where the
 * home page lists the same finding, the title matches it word for word.
 */

export type CaseKind = "analysis" | "consulting" | "apps" | "research";

export const CASE_FILTERS: readonly { id: "all" | CaseKind; label: string }[] = [
  { id: "all", label: "All" },
  { id: "analysis", label: "Analysis" },
  { id: "consulting", label: "Strategy and planning" },
  { id: "research", label: "Research and writing" },
  { id: "apps", label: "Apps" },
];

export type CaseLink = { label: string; href: string };

export type CaseStat = {
  /** "n = ", set apart from the number. */
  prefix?: string;
  value: number;
  suffix?: string;
  unit: string;
};

export type CaseEntry = {
  id: string;
  kind: CaseKind;
  title: string;
  /** The view-transition name on the title (unique per page). */
  vt: string;
  /** Where the title goes: the project's own page. */
  href: string;
  /** Role and period, as one sentence. */
  meta: string;
  summary: string;
  /**
   * The big number beside the entry: a sample size or the headline result,
   * nothing else. Left out where the project has neither (the two apps).
   */
  stat?: CaseStat;
  /** Which small exhibit sits beside the entry on the index. */
  exhibit: string;
  links: readonly CaseLink[];
};

export type KeyNumber = { value: string; label: string };

export type CaseDetail = {
  premise: string;
  /** The filled button under the premise, when it should differ from projects.ts. */
  primary?: CaseLink;
  didTitle: string;
  did: readonly string[];
  keyNumbers: readonly KeyNumber[];
  team?: ProjectTeam;
  documents: readonly CaseLink[];
  note?: string;
};

const NBSP = "\u00A0";
const N_EQ = `n${NBSP}=${NBSP}`;

const byId = (id: string): Project => {
  const project = projects.find((p) => p.id === id);
  if (!project) throw new Error(`Unknown project ${id}`);
  return project;
};

const meta = (p: Project) => `${p.role}, ${p.period}`;

/** A project's own links, minus internal links to this same route. */
const ownLinks = (p: Project): CaseLink[] => p.links.map((l) => ({ label: l.label, href: l.href }));

const pct = (r2: number) => (r2 * 100).toFixed(1);
const highRisks = SHMS_RISKS.filter((r) => r.level === "High").length;

const cfpb = byId("banking-fraud");
const rifflect = byId("rifflect");
const shms = byId("shms-rollout");
const cardedge = byId("cardedge");
const igWrapped = byId("ig-wrapped");
const nfl = byId("nfl-salary");
const portfolio = byId("portfolio");
const sec = byId("sec-football");

/** A class project's index entry, from its course file: the course page's own heading, summary and documents. */
function classEntry(p: (typeof CLASS_PROJECTS)[number]): CaseEntry {
  const c = courseOf(p);
  const f = c.featured;
  const size = teamSize(p);
  const k = p.stat !== undefined ? f.keyNumbers?.[p.stat] : undefined;
  const n = k ? Number(k.value.replace(/,/g, "")) : NaN;
  return {
    id: p.id,
    kind: p.kind,
    title: p.title ?? headingOf(f),
    vt: `project-${p.id}`,
    href: `/projects/${p.id}`,
    meta: `${c.code} ${badgePhrase(f.badge)}, ${size > 1 ? `${teamWords(size)}, ` : ""}${termLabel(c.term)}`,
    summary: lead(f.situation[0]),
    ...(k && Number.isFinite(n) ? { stat: { prefix: N_EQ, value: n, unit: k.label.toLowerCase() } } : {}),
    exhibit: p.id,
    links: [...projectDocs(p, "title").slice(0, 2), { label: "Course page", href: `/coursework/${c.slug}` }],
  };
}

/** Index order: the home page's five findings first, then the rest of projects.ts, then the other class projects. */
export const CASE_ENTRIES: readonly CaseEntry[] = [
  {
    id: cfpb.id,
    kind: "analysis",
    title: "Over 82% of 35,000 bank complaints fell in just three products",
    vt: "finding-cfpb",
    href: `/projects/${cfpb.id}`,
    meta: `DS 2500 capstone, four-person team, ${cfpb.period}`,
    summary: `A four-person team pulled ${CFPB_WINDOW.perBank.toLocaleString("en-US")} complaints from each of seven banks through the CFPB API. Eight years after its 2016 scandal, Wells Fargo had the highest checking-account share (45.5%), and TD Bank served as a baseline before its 2024 penalty.`,
    stat: { prefix: N_EQ, value: CFPB.n, unit: CFPB.unit },
    exhibit: "cfpb",
    links: [
      { label: "Report", href: CFPB.report },
      { label: "Slides", href: CFPB.slides },
      { label: "Course page", href: CFPB.course },
    ],
  },
  {
    id: "referee",
    kind: "analysis",
    title: "One season can\u2019t show Premier League referees favor the home team",
    vt: "finding-referee",
    href: "/projects/referee",
    meta: "DS 3000 team project, three-person team, Fall 2026",
    summary: `Home teams got ${Math.abs(REFEREE.estimate).toFixed(2)} fewer yellow cards per match at equal ${REFEREE.heldConstant}, but the interval runs from ${signed(REFEREE.lo)} to ${signed(REFEREE.hi)}. Regression coded by hand.`,
    stat: { prefix: N_EQ, value: REFEREE.n, unit: REFEREE.unit },
    exhibit: "referee",
    links: [
      { label: "Report", href: REFEREE.report },
      { label: "Course page", href: REFEREE.course },
    ],
  },
  {
    id: rifflect.id,
    kind: "consulting",
    title: `We narrowed ${RIFFLECT.schools} New England schools to ${RIFFLECT.launch} launch campuses for Rifflect`,
    vt: `project-${rifflect.id}`,
    href: `/projects/${rifflect.id}`,
    meta: meta(rifflect),
    summary: `I led the expansion strategy for a college startup: an eight-factor score out of 100, then ${RIFFLECT.tests} sensitivity tests. The same six won in ${RIFFLECT_TESTS.sameSixWon} of the nine tests, and ${RIFFLECT_TESTS.heldInAll} held in all nine.`,
    stat: { prefix: N_EQ, value: RIFFLECT.schools, unit: RIFFLECT.unit },
    exhibit: "rifflect",
    links: ownLinks(rifflect),
  },
  {
    id: "rate-shifts",
    kind: "analysis",
    title: `Only ${RATE_SHIFTS.deRisked} of ${RATE_SHIFTS.funds} funds cut rate-sensitive stocks before the 2026 hike`,
    vt: "finding-rate-shifts",
    href: "/projects/rate-shifts",
    meta: "CS 3200 group database project, six-person team, Fall 2026",
    summary:
      "A six-person study of ten funds\u2019 13F filings around the September 2026 Fed hike. I built the 11-table MySQL schema and loaded the rate data; the 2-year Treasury yield moved about a quarter before the Fed did.",
    stat: { prefix: N_EQ, value: RATE_SHIFTS.holdings, unit: RATE_SHIFTS.unit },
    exhibit: "rate-shifts",
    links: [{ label: "Course page", href: RATE_SHIFTS.course }],
  },
  {
    id: sec.id,
    kind: "analysis",
    title: "Athletic spending is significant but explains under 9% of SEC standings",
    vt: "finding-sec",
    href: `/projects/${sec.id}`,
    meta: `Business Statistics final project (MGSC 2301), four-person team, ${sec.period}`,
    summary: `Total athletic department spending against final standings for ${SEC_FIT.programs} programs over five seasons: p = ${SEC.p}, but spending explained only ${pct(SEC.r2)}% of the variance, so I call the evidence weak.`,
    stat: { prefix: N_EQ, value: SEC.n, unit: SEC.unit },
    exhibit: "sec",
    links: [
      { label: "Report", href: SEC.report },
      { label: "Course page", href: SEC.course },
    ],
  },
  {
    id: shms.id,
    kind: "consulting",
    title: `A ${SHMS_TOTAL.workingDays}-working-day rollout plan in five phases, with ${highRisks} of ${SHMS_TOTAL.risks} risks rated high`,
    vt: `project-${shms.id}`,
    href: `/projects/${shms.id}`,
    meta: meta(shms),
    summary: `A plan for a course case set at a fictional hospital: a Microsoft Project schedule of ${SHMS_TOTAL.workTasks} work tasks in five phases, a power-interest stakeholder matrix, and a ranked risk register.`,
    stat: { value: SHMS_TOTAL.workingDays, unit: "working days, June 2026 to February 2027" },
    exhibit: "shms",
    links: ownLinks(shms).map((l) => (l.href.endsWith(".pdf") ? { ...l, label: "Report" } : l)),
  },
  {
    id: cardedge.id,
    kind: "apps",
    title: "A poker and blackjack trainer that tests each move against a 95% interval",
    vt: `project-${cardedge.id}`,
    href: `/projects/${cardedge.id}`,
    meta: meta(cardedge),
    summary: cardedge.tagline ?? cardedge.premise,
    exhibit: "cardedge",
    links: ownLinks(cardedge),
  },
  {
    id: igWrapped.id,
    kind: "apps",
    title: "An Instagram export analyzer where the raw export never leaves your device",
    vt: `project-${igWrapped.id}`,
    href: `/projects/${igWrapped.id}`,
    meta: meta(igWrapped),
    summary: igWrapped.tagline ?? igWrapped.premise,
    exhibit: "ig-wrapped",
    links: ownLinks(igWrapped),
  },
  {
    id: nfl.id,
    kind: "analysis",
    // The midway check's numbers (team deck, as read in his chats); the final
    // model results live in the team's GitHub.
    title: "At the midway check, quarterback spending tracked win percentage only weakly (about\u00a00.13)",
    vt: `project-${nfl.id}`,
    href: `/projects/${nfl.id}`,
    meta: meta(nfl),
    summary: nfl.tagline ?? nfl.premise,
    stat: { prefix: `n${NBSP}\u2248${NBSP}`, value: 2633, unit: "games in the merged modeling set, 2013 to 2022 seasons" },
    exhibit: "nfl",
    links: ownLinks(nfl),
  },
  {
    id: portfolio.id,
    kind: "apps",
    title: `This site publishes ${documentsPublished} documents, and every count on it comes from its data files`,
    vt: `project-${portfolio.id}`,
    href: `/projects/${portfolio.id}`,
    meta: meta(portfolio),
    summary: portfolio.tagline ?? portfolio.premise,
    stat: { value: documentsPublished, unit: "documents published" },
    exhibit: "portfolio",
    links: ownLinks(portfolio),
  },
  // Every other class final project, built from its course file (src/lib/course-projects.ts).
  ...CLASS_PROJECTS.filter((p) => p.id !== "referee" && p.id !== "rate-shifts").map(classEntry),
];

/** Projects with a case page, in index order (for previous and next links). */
export const CASE_ORDER: readonly string[] = CASE_ENTRIES.filter((e) => e.href === `/projects/${e.id}`).map(
  (e) => e.id,
);

export function caseEntry(id: string): CaseEntry | undefined {
  return CASE_ENTRIES.find((e) => e.id === id);
}

/** Case-page content per project, in addition to projects.ts. */
export const CASE_DETAILS: Record<string, CaseDetail> = {
  [cfpb.id]: {
    premise: `We asked whether major penalties change how banks treat customers, using complaints filed with the Consumer Financial Protection Bureau. The complaints run from ${CFPB_WINDOW.from} to ${CFPB_WINDOW.to}, so the study is a snapshot, not a before-and-after: Wells Fargo is the case study eight years after its 2016 scandal, and TD Bank is a baseline before its October 2024 penalty.`,
    didTitle: "What the team did",
    did: [
      `Pulled ${CFPB_WINDOW.perBank.toLocaleString("en-US")} complaints for each of seven banks from the CFPB API, page by page, and merged them into one ${CFPB.n.toLocaleString("en-US")}-record table with about 20 fields per complaint.`,
      "Mapped the exact company names the API requires to clean display labels.",
      "Compared products, issues, and company responses across banks with counts, percentages, and cross-tabulations.",
      "Kept the conclusions descriptive: the window is about four months, counts are not normalized by bank size, and a complaint is not proof of wrongdoing.",
    ],
    keyNumbers: [
      { value: "Over 82%", label: "of the complaints were about three products" },
      { value: CFPB.n.toLocaleString("en-US"), label: "complaints" },
      { value: String(CFPB_WINDOW.banks), label: `banks, ${CFPB_WINDOW.perBank.toLocaleString("en-US")} complaints each` },
      { value: "45.5%", label: "of Wells Fargo\u2019s complaints were about checking or savings" },
    ],
    team: courseTeams.ds2500,
    documents: [
      { label: "Final report (PDF)", href: CFPB.report },
      { label: "Presentation (PDF)", href: CFPB.slides },
      { label: "DS 2500 course page", href: CFPB.course },
    ],
  },
  [rifflect.id]: {
    premise: rifflect.premise,
    didTitle: "What I did",
    did: rifflect.bullets,
    keyNumbers: [
      { value: String(RIFFLECT.schools), label: "New England schools screened" },
      { value: String(RIFFLECT.shortlist), label: "candidates" },
      { value: String(RIFFLECT.launch), label: "launch campuses" },
      { value: String(RIFFLECT.tests), label: "sensitivity tests on the ranking" },
    ],
    team: rifflectTeam,
    documents: [{ label: "The full case study", href: RIFFLECT.caseStudy }],
    note: rifflect.note,
  },
  [shms.id]: {
    premise: `A plan for the rollout of a smart health monitoring system across ten inpatient wards, set at a fictional hospital for a course case: scope and governance, a work breakdown structure, a Microsoft Project schedule with dependencies and milestones, a power-interest stakeholder matrix, and ${SHMS_TOTAL.risks} ranked risks.`,
    didTitle: "What I did",
    did: [
      "Defined the project scope and governance structure.",
      "Broke the work into five phases in a work breakdown structure.",
      `Built the schedule in Microsoft Project: ${SHMS_TOTAL.workTasks} work tasks with finish-to-start dependencies and a milestone at the end of each phase.`,
      "Assigned responsibilities in a RACI matrix and mapped stakeholders by power and interest.",
      `Ranked ${SHMS_TOTAL.risks} risks by probability and impact, with a response for each.`,
    ],
    keyNumbers: [
      { value: String(SHMS_TOTAL.workingDays), label: "working days, June 1, 2026 to February 28, 2027" },
      { value: String(SHMS_TOTAL.workTasks), label: "work tasks" },
      { value: String(SHMS_TOTAL.phases), label: "phases, each ending in a milestone" },
      { value: `${highRisks} of ${SHMS_TOTAL.risks}`, label: "risks rated high" },
    ],
    documents: [
      { label: "Final report (PDF)", href: "/documents/mg4057-shms-final-report.pdf" },
      { label: "MG 4057 course page", href: "/coursework/mg4057" },
    ],
  },
  [cardedge.id]: {
    premise: cardedge.premise,
    didTitle: "What I built",
    did: cardedge.bullets,
    keyNumbers: [
      { value: "61", label: "automated tests passing, version 0.3.1" },
      { value: "86.86%", label: "line coverage, version 0.3.0" },
      { value: "82%", label: "statement coverage, version 0.3.0" },
    ],
    documents: ownLinks(cardedge),
  },
  [igWrapped.id]: {
    premise: igWrapped.premise,
    didTitle: "What I built",
    did: igWrapped.bullets,
    keyNumbers: [
      { value: "1,028", label: "files in the real export it was tested on" },
      { value: "232", label: "JSON files in that export, parsed in the browser" },
      { value: "About 246 MB", label: "the export’s size, handled without a crash" },
    ],
    documents: ownLinks(igWrapped),
    note: igWrapped.note,
  },
  [nfl.id]: {
    premise: nfl.premise,
    didTitle: "What I did",
    did: nfl.bullets,
    keyNumbers: [
      { value: "About 0.13", label: "correlation of quarterback spending with win percentage, at the midway check" },
      { value: "About 2,633", label: "games in the merged modeling set, at the midway check" },
      { value: "10", label: "seasons of salary allocation, 2013 to 2022" },
      { value: "4", label: "people on the team, which I led" },
    ],
    documents: ownLinks(nfl),
  },
  [portfolio.id]: {
    premise: portfolio.premise,
    didTitle: "What I built",
    did: portfolio.bullets,
    keyNumbers: [
      { value: String(documentsPublished), label: "documents published" },
      { value: String(coursesCompleted), label: "courses with their own pages" },
      { value: String(termsCompleted), label: "terms in the archive" },
    ],
    documents: ownLinks(portfolio),
  },
  [sec.id]: {
    premise: sec.premise,
    primary: { label: "Read the report", href: SEC.report },
    didTitle: "What the team did",
    did: [
      `Gathered total athletic department spending (from the federal EADA database) and final SEC standings for ${SEC_FIT.programs} programs over five seasons, 2020 to 2024.`,
      "Ran a simple linear regression of final standing on spending in SPSS, with t and F tests on the slope.",
      `Checked the fit: R\u00B2 of ${SEC_FIT.r2} and a standard error of ${SEC_FIT.se.toFixed(2)} places on a 1 to 14 scale.`,
      "Flagged the limits: spending is department-wide, not football-only, and standings are ranks, so the linear fit is a first pass.",
    ],
    keyNumbers: [
      { value: `${(SEC_FIT.r2 * 100).toFixed(1)}%`, label: `of the variance in standings explained (R\u00B2\u00a0=\u00a0${SEC_FIT.r2})` },
      { value: `p = ${SEC.p}`, label: `t = ${signed(SEC_FIT.t, 2)} on the slope` },
      { value: String(SEC_FIT.n), label: `program-seasons, ${SEC_FIT.programs} programs by ${SEC_FIT.seasons} seasons` },
      { value: signed(SEC_FIT.r, 3), label: "correlation, weak and negative (1 is the best rank)" },
    ],
    team: courseTeams.mgsc2301,
    documents: [
      { label: "Final report (PDF)", href: SEC.report },
      { label: "MGSC 2301 course page", href: SEC.course },
    ],
  },
};
