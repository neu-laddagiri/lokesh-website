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
 * The "Visual Story" previews are the three `pdf` embeds, titled with the
 * page's alt text. Their captions repeated the Documents cards (the 2000 to
 * 2026 span is in the project title), so each document keeps its card
 * description. The gold and navy tints of the old page are not carried over;
 * the template uses one accent per course.
 */
export const econ1115 = {
  slug: "econ1115",
  code: "ECON 1115",
  title: "Principles of Macroeconomics",
  term: "fall-2025",

  metaDescription:
    "Macroeconomics coursework covering GDP, inflation, fiscal and monetary policy, international trade, and a partnered Malaysia savings and investment analysis built on IMF World Economic Outlook data.",
  summary:
    "Studying economic growth, inflation, unemployment, fiscal policy, monetary policy, international trade, and global capital flows through real-world macroeconomic analysis.",
  tags: [
    "Macroeconomics",
    "Economic Growth",
    "IMF Data",
    "International Finance",
    "Policy Analysis",
  ],

  about: {
    heading: "Macroeconomics at the national and global scale.",
    paragraphs: [
      "ECON 1115 explored how entire economies function, from GDP and inflation to unemployment, fiscal policy, monetary policy, and long-run economic growth. The course extended into open-economy macroeconomics, covering international trade, saving and investment, and capital flows across borders.",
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
    headline: "Malaysia: savings, investment and capital flows.",
    situation: [
      "Done with a partner, Nevin Kannalath. We analyzed Malaysia's long-run economic performance using IMF World Economic Outlook data (April 2025) by examining GDP per capita, national savings, investment, current account balances, and government fiscal policy. The poster asks how domestic saving finances investment, how policy responded to global crises, and whether Malaysia invests enough.",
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
        "Research poster on Malaysia's savings, investment, and net capital flows using IMF WEO data, made with a partner.",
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

  embeds: [
    {
      kind: "pdf",
      deliverable: "poster",
      title: "First page of the Malaysia macroeconomic analysis poster",
      size: "thumbnail",
    },
    {
      kind: "pdf",
      deliverable: "instructions",
      title: "First page of the Malaysia macroeconomics project instructions",
      size: "thumbnail",
    },
    {
      kind: "pdf",
      deliverable: "syllabus",
      title: "First page of the ECON 1115 course syllabus",
      size: "thumbnail",
    },
  ],

  refs: { instructors: "econ1115", team: "econ1115" },

  reflection: {
    heading: "Macro theory, checked against IMF numbers.",
    paragraphs: [
      "ECON 1115 strengthened my understanding of national economic growth, international capital flows, and the institutions that shape global performance. Working with IMF datasets, evaluating fiscal and monetary policy responses, and studying open-economy macroeconomics gave me a framework for reading economic news with far more precision than before.",
      "The Malaysia project gave me practical experience using real-world international economic data to evaluate investment, savings, and policy decisions, not only macroeconomic theory in the abstract.",
    ],
  },

  headings: {
    documents: { heading: "Course files and deliverables." },
  },
} satisfies CourseData;
