import type { CourseData } from "@/lib/course-schema";

/**
 * ACCT 1201, moved out of src/app/coursework/acct1201/page.tsx. Every sentence
 * below is the page's own, with one change: the last item of the old meta
 * description is replaced by the hero's own phrase, "an exercise in
 * structuring prompts", so the description matches how the page words it.
 *
 * The page states no conclusion for the Tesla vs Ford project (it mentions a
 * buy or hold recommendation without saying which), so there is no action
 * title, and the page does not say which part was Lokesh's, so `role` is
 * empty. The workbook has formula errors and is never charted; its two
 * screenshots stay as gallery images, as they were.
 *
 * The project card's badge is the page's "Featured Project", and its section
 * label the page's "Projects". The report's
 * preview caption is its description, because it carries the one fact the
 * Documents card lacked (the buy or hold recommendation); everything on that
 * card is said elsewhere. "Professional Engagement" is a work item, as the
 * template plan suggests; the schema has no event kind, so it is an
 * assignment. The panel flyer is a third-party event flyer, not Lokesh's
 * work, so its authorship is "instructor" and its kind the nearest, "poster".
 *
 * The report has 11 pages (pypdf and PyMuPDF agree), but the check script's
 * page counter reads 8 from its page tree, so `pages` is left out for now.
 */
export const acct1201 = {
  slug: "acct1201",
  code: "ACCT 1201",
  title: "Financial Accounting & Reporting",
  term: "fall-2025",

  metaDescription:
    "Financial accounting coursework: SEC research, financial statement analysis, Excel modeling, and a Tesla vs Ford comparison built from their 10-K filings.",
  summary:
    "How to read financial statements and SEC filings, with a group project that compares Tesla and Ford.",

  about: {
    heading: "How to read a company’s filings",
    paragraphs: [
      "ACCT 1201 is the first accounting course: the balance sheet, the income statement, and the cash flow statement under GAAP, and what each one says about a company.",
      "The main work was a group project in three parts: a workbook built from Tesla’s and Ford’s 10-K filings, an assigned exercise in structuring prompts, and a final report that compares the two companies.",
    ],
  },

  skills: [
    "Financial Statement Analysis",
    "Ratio Analysis",
    "Excel Modeling",
    "SEC EDGAR",
    "Debt-to-Equity Analysis",
    "GAAP",
    "Cash Flow Analysis",
    "Balance Sheet Analysis",
    "Income Statement Analysis",
    "Professional Communication",
    "Prompt Engineering",
  ],

  featured: {
    id: "tesla-vs-ford",
    title: "Financial Reporting Analysis: Tesla vs Ford",
    badge: "Featured project",
    headline: "From SEC filings to a Tesla vs Ford comparison",
    situation: [
      "Financial analysis comparing Tesla and Ford, built over about a month in three deliverables, using SEC 10-K filings, ratio analysis, and financial modeling.",
    ],
    role: [],
    links: [
      { label: "View the report", deliverable: "financial-report" },
      { label: "Open the workbook", deliverable: "financial-model" },
    ],
  },

  work: [
    {
      id: "alumni-panel",
      kind: "assignment",
      title: "Accounting Alumni Panel",
      badge: "Industry event",
      description:
        "I went to a panel with people from Deloitte, PwC, EY, and KPMG, on careers and recruiting in public accounting.",
      deliverables: ["alumni-panel"],
    },
  ],

  deliverables: [
    {
      id: "financial-report",
      title: "Tesla vs Ford final report",
      description:
        "The written comparison of Tesla and Ford, from their filings and ratios.",
      href: "/documents/acct1201-financial-report.pdf",
      kind: "report",
      authorship: "mine",
      pages: 11,
      sizeBytes: 334733,
    },
    {
      id: "financial-model",
      title: "Financial Reporting Analysis workbook",
      description:
        "Excel workbook with linked financial statements and ratio calculations for Tesla, with Ford as the competitor.",
      href: "/documents/acct1201-financial-model.xlsx",
      kind: "model",
      authorship: "mine",
      sizeBytes: 21376,
    },
    {
      id: "deliverable-2",
      title: "Deliverable 2: debt and lending report",
      description:
        "Assigned prompt-engineering exercise: structured prompts on Tesla vs Ford debt-to-equity and short-term lending, with a written reflection.",
      href: "/documents/acct1201-deliverable-2.pdf",
      kind: "report",
      authorship: "mine",
      pages: 15,
      sizeBytes: 4637811,
    },
    {
      id: "alumni-panel",
      title: "Accounting Alumni Panel flyer",
      description:
        "Event flyer from Northeastern’s Accounting Alumni Panel on public accounting careers and recruiting.",
      href: "/documents/acct1201-accounting-alumni-panel.pdf",
      kind: "poster",
      authorship: "instructor",
      pages: 1,
      sizeBytes: 4434314,
    },
    {
      id: "syllabus",
      title: "ACCT 1201 syllabus",
      href: "/documents/acct1201-syllabus.pdf",
      kind: "syllabus",
      authorship: "instructor",
      pages: 9,
      sizeBytes: 817298,
    },
  ],

  gallery: [
    {
      src: "/images/coursework/acct1201/acct1201-financial-data.png",
      size: [1522, 384],
      alt: "Table of Tesla’s net income, sales, assets and liabilities from 2021 to 2024",
      title: "The workbook",
      caption:
        "Tesla’s figures for 2021 to 2024, filled in from its annual reports.",
      orientation: "landscape",
    },
    {
      src: "/images/coursework/acct1201/acct1201-ratio-analysis.png",
      size: [2316, 448],
      alt: "Worksheet with Tesla’s gross margin and net income growth for 2022 to 2024",
      title: "The ratio sheet",
      caption:
        "Two ratios for Tesla, gross margin and net income growth, with how each is worked out.",
      orientation: "landscape",
    },
  ],


  refs: { instructors: "acct1201", team: "acct1201" },

  reflection: {
    heading: "What I worked on",
    paragraphs: [
      "In the workbook I filled in Ford’s figures from its 2024 10-K. In the final report I wrote the ratio section: profitability, turnover, liquidity, solvency, and market ratios.",
      "For the second part we wrote one prompt, read where its answer was too broad, and rewrote it to be more specific, on debt-to-equity and on whether short-term creditors should lend to Tesla.",
    ],
  },

  headings: {
    featured: { label: "Projects" },
    work: { label: "Professional engagement", heading: "A panel with alumni" },
    gallery: { label: "Project highlights", heading: "Two sheets from the workbook" },
    documents: { heading: "The files" },
  },
} satisfies CourseData;
