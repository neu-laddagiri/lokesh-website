import type { FindingLink } from "@/lib/lab/findings";
import { SHMS_TOTAL } from "@/lib/project-figures";

/**
 * What Lokesh made in each course, and which published documents belong to it.
 *
 * Prototype note: the course list, titles, terms, and page links come from
 * coursework-archive.ts. The archive has no "what I made" line or document
 * list per course, so they sit here, keyed by course code. Written from the
 * course descriptions and the files in public/documents.
 */
export type CourseRow = {
  made: string;
  docs: readonly FindingLink[];
};

const doc = (file: string) => `/documents/${encodeURIComponent(file)}`;

export const COURSE_ROWS: Record<string, CourseRow> = {
  "MATH 1231": {
    made: "A team T-shirt sales campaign built on marginal analysis",
    docs: [{ label: "Campaign", href: doc("math1231-tshirt-sales-campaign.pdf") }],
  },
  "ACCT 1201": {
    made: "Financial report and Excel model from SEC filings, Tesla against Ford",
    docs: [{ label: "Report", href: doc("acct1201-financial-report.pdf") }],
  },
  "CS 1200": { made: "Git, GitHub, and version control practice", docs: [] },
  "CS 1800": { made: "Logic, proofs, graph theory, and Big-O analysis", docs: [] },
  "ECON 1115": {
    made: "A partnered Malaysia savings analysis on IMF data, as a poster",
    docs: [{ label: "Poster", href: doc("econ1115-malaysia-analysis-poster.pdf") }],
  },
  "HONR 1102": {
    made: "A reflection essay and a StoryMap on youth mental health and digital access",
    docs: [{ label: "Essay", href: doc("honr1102-reflection-essay.pdf") }],
  },
  "DS 2500": {
    made: "The banking fraud study: roughly 35,000 CFPB complaints",
    docs: [{ label: "Report", href: doc("ds2500-banking-fraud-final-report.pdf") }],
  },
  "ENGW 1111": {
    made: "A StoryMap on how Boston\u2019s sports spaces shape the city\u2019s identity",
    docs: [],
  },
  "FINA 2201": { made: "DCF valuation, CAPM, and capital budgeting on a BA II Plus calculator", docs: [] },
  "GBST 1012": {
    made: "A team study of overtourism in Seoul and New York",
    docs: [{ label: "Slides", href: doc("Tourism Presentation.pdf") }],
  },
  "MKTG 2201": {
    made: "The Calyx Flowers case, Spotify Match strategy, and a marketing simulation",
    docs: [{ label: "Calyx case", href: doc("mktg2201-calyx-flowers-case-study.pdf") }],
  },
  "MGSC 2301": {
    made: "The SEC football regression in SPSS, 70 program-seasons",
    docs: [{ label: "Report", href: doc("mgsc2301-sec-regression-project.pdf") }],
  },
  "ACCT 2301": { made: "Cost analysis, budgeting, and variance analysis", docs: [] },
  "MGMT 3530": {
    made: `A ${SHMS_TOTAL.workingDays}-working-day, ${SHMS_TOTAL.workTasks}-task rollout plan for a health monitoring system`,
    docs: [{ label: "Report", href: doc("mg4057-shms-final-report.pdf") }],
  },
  "CS 1210": {
    made: "Resume, cover letter, elevator pitch, and a mock case interview",
    docs: [],
  },
  "CS 3200": {
    made: "An 11-table MySQL database for the Rate Shifts study",
    docs: [{ label: "Poster", href: doc("cs3200-hw2-gene-disease-poster.pdf") }],
  },
  "DS 3000": {
    made: "The referee study, with regression coded by hand",
    docs: [{ label: "Report", href: doc("ds3000-referee-final-report.pdf") }],
  },
  "DS 3500": {
    made: "Vibe Check, a Spotify genre explorer with FastAPI and 51 tests",
    docs: [],
  },
  "INTB 1203": {
    made: "A seven-person plan for Costco to enter Chile",
    docs: [{ label: "Paper", href: doc("intb1203-costco-chile-final-paper.pdf") }],
  },
};
