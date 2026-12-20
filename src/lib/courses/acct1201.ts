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
 * The page's card badge is "Featured Project", so the section label is the
 * page's "Projects" to avoid saying "Featured Project" twice. The report's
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
    "Financial Accounting coursework including SEC research, financial statement analysis, Excel financial modeling, Tesla vs Ford valuation, and an exercise in structuring prompts.",
  summary:
    "Analyzing public companies using financial statements, SEC filings, Excel financial modeling, ratio analysis, and professional reporting, plus an exercise in structuring prompts.",

  about: {
    heading: "Accounting as the language of business.",
    paragraphs: [
      "ACCT 1201 introduced the foundations of financial accounting and reporting: how organizations measure performance, communicate results, and support decisions through standardized financial information. The course built fluency in reading balance sheets, income statements, and cash flow statements under GAAP, while connecting accounting outputs to real business interpretation.",
      "Across lectures, Excel modeling, SEC EDGAR research, ratio analysis, and written deliverables, I practiced reading public filings, comparing companies, and writing up the conclusions. Topics spanned financial statement analysis, corporate reporting, business decision making, and professional communication, including an assigned exercise in structuring prompts.",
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
    badge: "Featured Project",
    headline: "From SEC filings to a Tesla vs Ford comparison.",
    situation: [
      "Financial analysis comparing Tesla and Ford, built over about a month in three deliverables, using SEC 10-K filings, ratio analysis, and financial modeling.",
    ],
    role: [],
    links: [
      { label: "View Report", deliverable: "financial-report" },
      { label: "Open Workbook", deliverable: "financial-model" },
    ],
  },

  work: [
    {
      id: "alumni-panel",
      kind: "assignment",
      title: "Accounting Alumni Panel",
      badge: "Industry Event",
      description:
        "Attended Northeastern University's Accounting Alumni Panel featuring professionals from Deloitte, PwC, EY, and KPMG discussing public accounting careers, internships, recruiting, and industry expectations.",
      deliverables: ["alumni-panel"],
    },
  ],

  deliverables: [
    {
      id: "financial-report",
      title: "Tesla vs Ford Final Report",
      description:
        "Written investment analysis synthesizing SEC research, ratio trends, and a buy or hold recommendation.",
      href: "/documents/acct1201-financial-report.pdf",
      kind: "report",
      authorship: "mine",
      sizeBytes: 334733,
    },
    {
      id: "financial-model",
      title: "Financial Reporting Analysis Workbook",
      description:
        "Excel workbook with linked financial statements and ratio calculations for Tesla, with Ford as the competitor.",
      href: "/documents/acct1201-financial-model.xlsx",
      kind: "model",
      authorship: "mine",
      sizeBytes: 26154,
    },
    {
      id: "deliverable-2",
      title: "Deliverable 2: AI Report",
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
      title: "Accounting Alumni Panel Flyer",
      description:
        "Event flyer from Northeastern's Accounting Alumni Panel on public accounting careers and recruiting.",
      href: "/documents/acct1201-accounting-alumni-panel.pdf",
      kind: "poster",
      authorship: "instructor",
      pages: 1,
      sizeBytes: 4434314,
    },
    {
      id: "syllabus",
      title: "ACCT 1201 Syllabus",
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
      alt: "Excel financial model with linked statements and ratio calculations",
      title: "Excel Financial Model",
      caption:
        "Integrated workbook connecting income statement, balance sheet, and cash flow data.",
      orientation: "landscape",
    },
    {
      src: "/images/coursework/acct1201/acct1201-ratio-analysis.png",
      alt: "Financial ratio analysis spreadsheet comparing Tesla and Ford",
      title: "Financial Ratio Analysis",
      caption:
        "Ratio worksheet evaluating liquidity, profitability, efficiency, and leverage.",
      orientation: "landscape",
    },
  ],

  embeds: [
    {
      kind: "pdf",
      deliverable: "financial-report",
      title: "First page of the Tesla vs Ford financial reporting analysis",
      size: "thumbnail",
    },
    {
      kind: "pdf",
      deliverable: "alumni-panel",
      title: "First page of the Northeastern Accounting Alumni Panel event flyer",
      size: "thumbnail",
    },
  ],

  refs: { instructors: "acct1201", team: "acct1201" },

  reflection: {
    heading: "Carrying accounting forward into my work.",
    paragraphs: [
      "ACCT 1201 changed how I read business information. Before this course, financial statements felt like abstract tables; by the end, they read as accounts of strategy, risk, and performance. The Tesla vs Ford project pushed me to move from collecting numbers to building an argument from SEC filings, ratio trends, and an Excel model.",
      "Deliverable 2 was an assigned exercise in structuring prompts. We wrote one prompt, read where its answer was too broad, then rewrote it to be more specific, on debt-to-equity and on whether short-term creditors should lend to Tesla. I carry the spreadsheet skills and that habit of specifying what I am asking into co-op and analytics work.",
    ],
  },

  headings: {
    featured: { label: "Projects" },
    work: { label: "Professional engagement", heading: "Beyond the classroom." },
    gallery: { label: "Project highlights", heading: "Key visuals from the project." },
    documents: { heading: "Course files and deliverables." },
  },
} satisfies CourseData;
