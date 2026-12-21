import type { CourseData } from "@/lib/course-schema";

/**
 * FINA 2201, moved out of src/app/coursework/fina2201/page.tsx and its layout.
 * Every sentence below is the page's own. Labels, link text and titles are in
 * sentence case.
 *
 * The page has no project. Its "Featured Coursework" card, the Corporate
 * Finance Toolkit, is the featured entry under that label, and its one button
 * opened the syllabus. The page states no conclusion, so no action title, and
 * the coursework was solo, so no team.
 *
 * The "Visual Story" section is a paragraph and ten concept tiles that carry a
 * title and nothing else. No field holds titles without a body, so the section
 * is `extras`: the note is its heading and paragraph, and the ten neutral
 * callouts after it are the tiles, in the page's order.
 *
 * The syllabus is the only published file.
 */
export const fina2201 = {
  slug: "fina2201",
  code: "FINA 2201",
  title: "Financial Management",
  term: "spring-2026",

  metaDescription:
    "Corporate finance coursework covering DCF valuation, capital budgeting, CAPM, bond and stock valuation, and cost of capital, worked on a BA II Plus financial calculator.",
  summary:
    "Studying corporate finance, valuation, capital budgeting, financial markets, and investment decision making through quantitative financial analysis.",
  tags: [
    "Corporate Finance",
    "DCF Valuation",
    "CAPM",
    "Capital Budgeting",
    "Financial Modeling",
  ],

  about: {
    heading: "Financial decision-making in modern business.",
    paragraphs: [
      "FINA 2201 introduced the financial principles used by businesses to evaluate investments, raise capital, manage risk, and maximize firm value.",
      "The course emphasized discounted cash flow valuation, time value of money, financial statement analysis, stock and bond valuation, cost of capital, and capital budgeting. Throughout the semester I developed stronger spreadsheet modeling skills while learning how financial managers evaluate investment opportunities and financing decisions.",
    ],
  },

  skills: [
    "Financial Statement Analysis",
    "Time Value of Money",
    "Discounted Cash Flow",
    "Corporate Valuation",
    "Capital Budgeting",
    "CAPM",
    "Bond Valuation",
    "Stock Valuation",
    "Cost of Capital",
    "Risk & Return",
    "BA II Plus Financial Calculator",
    "Investment Decision Making",
  ],

  featured: {
    id: "corporate-finance-toolkit",
    title: "Corporate Finance Toolkit",
    badge: "Course Toolkit",
    headline: "Corporate finance in practice.",
    situation: [
      "A collection of finance concepts, valuation methods, spreadsheet modeling techniques, and quantitative decision-making tools developed throughout the semester.",
    ],
    role: [],
    links: [{ label: "View the syllabus", deliverable: "syllabus" }],
  },

  deliverables: [
    {
      id: "syllabus",
      title: "Course syllabus",
      description:
        "Official Northeastern University syllabus outlining learning objectives, course topics, grading, and semester schedule.",
      href: "/documents/fina2201-syllabus.pdf",
      kind: "syllabus",
      authorship: "instructor",
      pages: 8,
      sizeBytes: 524562,
    },
  ],

  refs: { instructors: "fina2201" },

  reflection: {
    heading: "Building the financial foundation for business analysis.",
    paragraphs: [
      "FINA 2201 strengthened my understanding of how businesses make financial decisions using quantitative analysis. Learning valuation methods, discounted cash flow models, and capital budgeting frameworks gave me practical tools that directly connect finance with data analytics and business strategy.",
      "The course also reinforced spreadsheet modeling, financial reasoning, and investment analysis, skills that complement my studies in business administration and data science while preparing me for future work in corporate finance, consulting, and analytics.",
    ],
  },

  headings: {
    featured: { label: "Featured coursework" },
    documents: { heading: "Course files." },
  },

  extras: [
    {
      kind: "note",
      title: "Major finance concepts from the semester.",
      body: "FINA 2201 connected foundational theory with practical decision-making, from valuing cash flows across time to evaluating how firms finance operations, manage risk, and allocate capital across competing investment opportunities.",
    },
    { kind: "callout", tone: "neutral", title: "Time value of money" },
    { kind: "callout", tone: "neutral", title: "Discounted cash flow" },
    { kind: "callout", tone: "neutral", title: "Bond valuation" },
    { kind: "callout", tone: "neutral", title: "Stock valuation" },
    { kind: "callout", tone: "neutral", title: "Capital budgeting" },
    { kind: "callout", tone: "neutral", title: "CAPM" },
    { kind: "callout", tone: "neutral", title: "Cost of capital" },
    { kind: "callout", tone: "neutral", title: "Financial markets" },
    { kind: "callout", tone: "neutral", title: "Risk & return" },
    { kind: "callout", tone: "neutral", title: "Corporate financing" },
  ],
} satisfies CourseData;
