import { documentsPublished } from "@/lib/site-facts";

/**
 * Every published document, by course code (the Northeastern code the archive
 * shows, so MG 4057 is under MGMT 3530).
 *
 * The counts are the audited ones from the remodel data inventory
 * (handoff/remodel/research/motion/data-inventory.md, section 9, "Documents
 * per course"). The rule behind them: the 46 files in public/documents, minus
 * 13 syllabi, 2 assignment prompts, the instructor's Calyx case, and the
 * resume, leaves 29, which is `documentsPublished` in site-facts.ts.
 *
 * COURSE_ROWS in lab/course-rows.ts lists one featured file per course, so
 * never count documents from it. The links below follow each course page's
 * own document list, in the page's order. Several are team work (see
 * teams.ts); nothing here says who wrote what.
 */
export const DOCUMENT_COUNTS = {
  "MATH 1231": 1,
  "ACCT 1201": 4,
  "CS 1200": 0,
  "CS 1800": 0,
  "ECON 1115": 1,
  "HONR 1102": 1,
  "DS 2500": 2,
  "ENGW 1111": 0,
  "FINA 2201": 0,
  "GBST 1012": 2,
  "MKTG 2201": 11,
  "MGSC 2301": 1,
  "ACCT 2301": 0,
  "MGMT 3530": 1,
  "CS 1210": 0,
  "CS 3200": 1,
  "DS 3000": 1,
  "DS 3500": 0,
  "INTB 1203": 3,
} as const satisfies Record<string, number>;

export type CourseCode = keyof typeof DOCUMENT_COUNTS;

export type CourseDocument = {
  label: string;
  href: string;
  /** The ACCT 1201 workbook is the one file that is not a PDF. */
  format: "pdf" | "xlsx";
};

const pdf = (label: string, file: string): CourseDocument => ({
  label,
  href: `/documents/${encodeURIComponent(file)}`,
  format: "pdf",
});

export const COURSE_DOCUMENTS: Record<CourseCode, readonly CourseDocument[]> = {
  "MATH 1231": [pdf("T-shirt sales campaign", "math1231-tshirt-sales-campaign.pdf")],
  "ACCT 1201": [
    pdf("Tesla and Ford report", "acct1201-financial-report.pdf"),
    { label: "Excel workbook", href: "/documents/acct1201-financial-model.xlsx", format: "xlsx" },
    pdf("Deliverable 2", "acct1201-deliverable-2.pdf"),
    pdf("Alumni panel flyer", "acct1201-accounting-alumni-panel.pdf"),
  ],
  "CS 1200": [],
  "CS 1800": [],
  "ECON 1115": [pdf("Malaysia poster", "econ1115-malaysia-analysis-poster.pdf")],
  "HONR 1102": [pdf("Reflection essay", "honr1102-reflection-essay.pdf")],
  "DS 2500": [
    pdf("Final report", "ds2500-banking-fraud-final-report.pdf"),
    pdf("Slides", "ds2500-banking-fraud-presentation.pdf"),
  ],
  "ENGW 1111": [],
  "FINA 2201": [],
  "GBST 1012": [
    pdf("Research paper", "GBST Tourism Group.pdf"),
    pdf("Slides", "Tourism Presentation.pdf"),
  ],
  "MKTG 2201": [
    pdf("Calyx case study", "mktg2201-calyx-flowers-case-study.pdf"),
    pdf("Market research proposal", "mktg2201-dunkin-vs-starbucks-market-research.pdf"),
    pdf("Super Bowl ad analysis", "mktg2201-super-bowl-ad-analysis.pdf"),
    pdf("Digital marketing audit", "mktg2201-digital-marketing-audit.pdf"),
    pdf("Apple strategy", "mktg2201-apple-promotion-and-place-strategy.pdf"),
    pdf("Spotify Match strategy", "mktg2201-spotify-match-marketing-strategy.pdf"),
    pdf("Simulation summary 1", "mktg2201-marketing-simulation-summary-1.pdf"),
    pdf("Simulation summary 2", "mktg2201-marketing-simulation-summary-2.pdf"),
    pdf("Simulation summary 3", "mktg2201-marketing-simulation-summary-3.pdf"),
    pdf("Strategy defense slides", "mktg2201-marketing-strategy-defense-presentation.pdf"),
    pdf("Strategy defense script", "mktg2201-marketing-strategy-defense-script.pdf"),
  ],
  "MGSC 2301": [pdf("Regression report", "mgsc2301-sec-regression-project.pdf")],
  "ACCT 2301": [],
  "MGMT 3530": [pdf("Final report", "mg4057-shms-final-report.pdf")],
  "CS 1210": [],
  "CS 3200": [pdf("Gene overlap poster", "cs3200-hw2-gene-disease-poster.pdf")],
  "DS 3000": [pdf("Final report", "ds3000-referee-final-report.pdf")],
  "DS 3500": [],
  "INTB 1203": [
    pdf("Final paper", "intb1203-costco-chile-final-paper.pdf"),
    pdf("Slides", "intb1203-costco-chile-presentation.pdf"),
    pdf("Ethics disputation", "intb1203-ethics-disputation.pdf"),
  ],
};

/** The documents for one archive course code; empty for a code not listed. */
export function documentsFor(code: string): readonly CourseDocument[] {
  return code in COURSE_DOCUMENTS ? COURSE_DOCUMENTS[code as CourseCode] : [];
}

/**
 * Problems with the lists above, as sentences. Empty when every list matches
 * its audited count and the counts sum to `documentsPublished`.
 */
export function documentCountProblems(): string[] {
  const problems: string[] = [];
  let total = 0;
  for (const [code, count] of Object.entries(DOCUMENT_COUNTS)) {
    total += count;
    const listed = COURSE_DOCUMENTS[code as CourseCode].length;
    if (listed !== count) problems.push(`${code} lists ${listed} documents but the audited count is ${count}.`);
  }
  if (total !== documentsPublished) {
    problems.push(`Per-course counts sum to ${total}, but site-facts says ${documentsPublished} documents.`);
  }
  return problems;
}

if (process.env.NODE_ENV !== "production") {
  for (const problem of documentCountProblems()) console.error(`course-documents: ${problem}`);
}
