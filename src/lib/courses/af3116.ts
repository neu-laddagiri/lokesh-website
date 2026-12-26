import type { CourseData } from "@/lib/course-schema";

/**
 * ACCT 2301, taken as AF 3116 at the American College of Greece, moved out of
 * src/app/coursework/af3116/page.tsx. Every sentence below is the page's own.
 * Edits: "AF3116" becomes "AF 3116" in the first About paragraph, and in house
 * style headings drop their closing periods and labels and h3 titles are
 * sentence case. Code, title and transferNote repeat the archive card, so the
 * badge reads ACCT 2301 and the kicker carries "Completed as AF 3116".
 *
 * The page has no featured project. Its "Major Coursework" card describes the
 * case exercises across the course, so it is one `work` item (its two
 * paragraphs joined), and the card's four key metrics are course-level
 * `stats`. The page's Documents section shows three labels with no file behind
 * them (Case Study Exercises, Budget Analysis, Cost Planning Models). A
 * deliverable needs a file, so they stay as a fact on that work item. The
 * syllabus is the page's one document link, from its hero.
 *
 * Credits: Deree's syllabus counts the course as 15 UK credits and 3 US credits,
 * shown here as Deree's. At Northeastern it transfers as ACCT 2301, 4 semester
 * hours, which is what the Greece page shows beside that code.
 *
 * The layout set no description, so `metaDescription` is left out and the
 * route falls back to the summary. That is also why this object is typed
 * rather than checked with `satisfies`: the route reads `metaDescription` off
 * the union of every course, and a literal type without the key fails tsc.
 */
export const af3116: CourseData & { slug: "af3116" } = {
  slug: "af3116",
  code: "ACCT 2301",
  title: "Management Accounting",
  term: "summer-i-2026",
  transferNote: "Completed as AF 3116",

  summary:
    "Using accounting information to evaluate performance, guide planning, and strengthen business decision making.",

  about: {
    heading: "The financial lens for managerial decision making",
    paragraphs: [
      "AF 3116 explored how managers use accounting information to make operational and strategic decisions. Rather than focusing on external financial reporting, the course emphasized internal decision support through cost analysis, budgeting, profitability evaluation, and performance measurement.",
      "Major topics included Cost-Volume-Profit (CVP) analysis, break-even analysis, relevant cost decision making, transfer pricing, budgetary planning and control, responsibility accounting, and cost behavior analysis. Through applied business scenarios and quantitative exercises, I learned how accounting data supports planning, resource allocation, and long-term organizational performance.",
    ],
  },

  topics: [
    {
      title: "Cost-volume-profit analysis",
      body: "Understanding how sales volume, costs, and pricing interact to affect profitability.",
    },
    {
      title: "Break-even analysis",
      body: "Determining the sales level required to cover costs and begin generating profit.",
    },
    {
      title: "Relevant cost decision making",
      body: "Identifying which costs matter when evaluating alternative business decisions.",
    },
    {
      title: "Budgetary control",
      body: "Using budgets and variance analysis to monitor performance and support planning.",
    },
  ],

  skills: [
    "Cost-Volume-Profit Analysis",
    "Break-Even Analysis",
    "Budgetary Planning",
    "Variance Analysis",
    "Relevant Cost Analysis",
    "Transfer Pricing",
    "Responsibility Accounting",
    "Managerial Decision Making",
  ],

  stats: [
    { value: "6", label: "Syllabus topics" },
    { value: "2", label: "Exams" },
    { value: "15", label: "UK credits at Deree" },
    { value: "3", label: "US credits at Deree" },
  ],

  work: [
    {
      id: "decision-analysis",
      kind: "case",
      badge: "Decision analysis",
      title: "Management Accounting Decision Analysis",
      description:
        "Throughout the course, I analyzed business scenarios involving pricing decisions, production planning, budgeting, and profitability assessment. Using managerial accounting techniques, I evaluated cost structures, identified relevant financial information, and developed recommendations designed to improve organizational performance. Case exercises required interpreting financial data, performing break-even and contribution margin analysis, evaluating alternative courses of action, and assessing how managerial decisions affect profitability and resource allocation.",
      facts: [
        {
          label: "Course deliverables and outputs",
          value: ["Case study exercises", "Budget analysis", "Cost planning models"],
        },
      ],
    },
  ],

  deliverables: [
    {
      id: "syllabus",
      title: "Syllabus",
      href: "/documents/af3116-syllabus.pdf",
      kind: "syllabus",
      authorship: "instructor",
      pages: 3,
      sizeBytes: 364013,
    },
  ],

  refs: { instructors: "af3116" },

  reflection: {
    heading: "What I carried forward from this course",
    paragraphs: [],
    points: [
      {
        title: "Costing a decision before it is made",
        body: "Managerial accounting provides information that helps leaders make better operational and long-term decisions.",
      },
      {
        title: "Not all costs matter equally",
        body: "Relevant cost analysis showed how decision quality depends on identifying information that actually changes outcomes.",
      },
      {
        title: "Budgets are management tools",
        body: "Budgeting and variance analysis provide a framework for planning, monitoring performance, and adapting strategy.",
      },
    ],
  },

  headings: {
    topics: { label: "Key concepts", heading: "Managerial accounting frameworks" },
    work: {
      label: "Major coursework",
      heading: "Applied analysis through real business cases",
    },
  },
};
