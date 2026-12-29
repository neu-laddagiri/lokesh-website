import type { CourseData } from "@/lib/course-schema";

/**
 * ECON 1115, moved out of src/app/coursework/econ1115/page.tsx. Every sentence
 * below is the page's own.
 *
 * The project's badge is the kind of project in the page's own words,
 * "partnered project". The old badge named the data source, IMF World Economic
 * Outlook, which the project paragraph already names.
 *
 * The page reports no result for the Malaysia poster, so there is no action
 * title and no exhibit: the poster's figures are approximate readings of an
 * IMF series the page does not print. The page names the partner but not who
 * did what, so `role` is empty; the partner comes from teams.ts.
 *
 * The captions of the "Visual Story" previews repeated the Documents cards
 * (the 2000 to 2026 span is in the project title), so each document keeps its
 * card description. The gold and navy tints of the old page are not carried over;
 * the template uses one accent per course.
 */
export const econ1115 = {
  slug: "econ1115",
  code: "ECON 1115",
  title: "Principles of Macroeconomics",
  term: "fall-2025",

  metaDescription:
    "Macroeconomics: GDP, inflation, fiscal and monetary policy, trade, and a partnered analysis of Malaysia’s savings and investment on IMF data.",
  summary:
    "Studying economic growth, inflation, unemployment, fiscal policy, monetary policy, international trade, and global capital flows.",
  tags: [
    "Macroeconomics",
    "Economic Growth",
    "IMF Data",
    "International Finance",
    "Policy Analysis",
  ],

  about: {
    heading: "How whole economies work",
    paragraphs: [
      "ECON 1115 is about whole economies: GDP, inflation, unemployment, growth, and what fiscal and monetary policy can do. It also covers trade, saving and investment, and capital flows between countries.",
      "The final project was a partnered macroeconomic analysis. Each pair chose one of four topics, and my partner and I took the Savings, Investment, and Net Capital Flows option for Malaysia, using IMF World Economic Outlook data from 2000 to 2026. We looked at how domestic saving finances investment, how policy responded to the 2009 and 2020 downturns, and how net capital flows relate to long-run growth.",
    ],
  },

  skills: [
    "Macroeconomic Analysis",
    "Economic Growth",
    "Fiscal Policy",
    "Monetary Policy",
    "International Trade",
    "Investment Analysis",
    "Current Account Analysis",
    "Capital Flows",
    "IMF Data",
    "Economic Visualization",
    "Policy Evaluation",
    "Research Communication",
  ],

  featured: {
    id: "malaysia-poster",
    title: "Malaysia: Savings, Investment and Net Capital Flows (2000 to 2026)",
    badge: "Partnered project",
    headline: "Malaysia: savings, investment and capital flows",
    situation: [
      "Done with a partner, Nevin Kannalath. We analyzed Malaysia’s long-run economic performance using IMF World Economic Outlook data (April 2025) by examining GDP per capita, national savings, investment, current account balances, and government fiscal policy. The poster asks how domestic saving finances investment, how policy responded to global crises, and whether Malaysia invests enough.",
    ],
    role: [],
    links: [
      { label: "View the poster", deliverable: "poster" },
      { label: "View the project instructions", deliverable: "instructions" },
    ],
  },

  deliverables: [
    {
      id: "poster",
      title: "Malaysia analysis poster",
      description:
        "Research poster on Malaysia’s savings, investment, and net capital flows using IMF WEO data, made with a partner.",
      href: "/documents/econ1115-malaysia-analysis-poster.pdf",
      kind: "poster",
      authorship: "mine",
      pages: 1,
      sizeBytes: 1309037,
    },
    {
      id: "instructions",
      title: "Project instructions",
      description:
        "Project brief, data sources, and analytical requirements for the partnered project.",
      href: "/documents/econ1115-project-instructions.pdf",
      kind: "prompt",
      authorship: "instructor",
      pages: 2,
      sizeBytes: 596690,
    },
    {
      id: "syllabus",
      title: "Course syllabus",
      description:
        "ECON 1115 syllabus covering macroeconomic theory, policy, and assessment structure.",
      href: "/documents/econ1115-syllabus.pdf",
      kind: "syllabus",
      authorship: "instructor",
      pages: 23,
      sizeBytes: 8400861,
    },
  ],


  refs: { instructors: "econ1115", team: "econ1115" },

  reflection: {
    heading: "Macro theory, checked against IMF numbers",
    paragraphs: [
      "In most years Malaysia saves more than it invests, so it lends to the rest of the world. That surplus peaked before 2008 and has narrowed since 2012.",
      "Saving fell from the high 30s as a share of GDP in the early 2000s to the low 20s by 2026. Investment settled at around 22 to 24 percent.",
    ],
  },

  headings: {
    documents: { heading: "The files" },
  },
} satisfies CourseData;
