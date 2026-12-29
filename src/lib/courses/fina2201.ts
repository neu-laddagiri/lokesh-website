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
 * v5.23: general sentences are gone, and so are the note and its ten title-only tiles: the calculator's last step lists the
 * same ten concepts (src/lib/v5/fina2201.ts).
 *
 * The syllabus is the only published file.
 */
export const fina2201 = {
  slug: "fina2201",
  code: "FINA 2201",
  title: "Financial Management",
  term: "spring-2026",

  metaDescription:
    "Corporate finance worked on a BA II Plus calculator: DCF valuation, capital budgeting, CAPM, bond and stock valuation, and cost of capital.",
  summary:
    "The first course in corporate finance: what money is worth over time, how bonds and stocks are priced, and which projects are worth paying for.",
  tags: [
    "Corporate Finance",
    "DCF Valuation",
    "CAPM",
    "Capital Budgeting",
    "Financial Modeling",
  ],

  about: {
    heading: "Corporate finance on a calculator",
    paragraphs: [
      "FINA 2201 ran online in 13 modules: accounting statements and ratios, the time value of money, bonds, stocks, capital budgeting, risk and return, and the cost of capital.",
      "The work was quizzes on every module and three exams, with a BA II Plus at hand.",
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
    headline: "Corporate finance in practice",
    situation: [
      "The course’s main ideas, worked through on a calculator you can press.",
    ],
    role: [],
    links: [{ label: "View the syllabus", deliverable: "syllabus" }],
  },

  deliverables: [
    {
      id: "syllabus",
      title: "Course syllabus",
      description:
        "Topics, grading and schedule.",
      href: "/documents/fina2201-syllabus.pdf",
      kind: "syllabus",
      authorship: "instructor",
      pages: 8,
      sizeBytes: 524562,
    },
  ],

  refs: { instructors: "fina2201" },

  headings: {
    featured: { label: "Featured coursework" },
    documents: { heading: "Course files." },
  },

} satisfies CourseData;
