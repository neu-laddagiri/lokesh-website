import type { CourseData } from "@/lib/course-schema";

/**
 * ACCT 2301, taken as AF 3116 at the American College of Greece, moved out of
 * src/app/coursework/af3116/page.tsx. Every sentence below is the page's own.
 * Edits: "AF3116" becomes "AF 3116" in the first About paragraph, and in house
 * style headings drop their closing periods and labels and h3 titles are
 * sentence case. Code, title and transferNote repeat the archive card, so the
 * badge reads ACCT 2301 and the kicker carries "Completed as AF 3116".
 *
 * The course has no project: it was graded on two written exams. The page's four key metrics are course-level `stats`, and
 * the syllabus is its one document. v5.23: the old "Major Coursework" card is gone. It named case studies, a budget
 * analysis and cost planning models, and nothing from the course shows them.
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
    "The numbers managers use inside a company: what a product costs, when it pays off, and what to budget.",

  about: {
    heading: "Accounting for the people running the company",
    paragraphs: [
      "AF 3116 is about the numbers managers use to plan, control and decide. The syllabus has six parts: manufacturing costs, cost-volume-profit analysis, absorption and variable costing, relevant costs, transfer pricing, and budgeting with responsibility accounting.",
      "I took it in person at Deree in May and June 2026. It was graded on two written exams, with textbook problems to hand in between them.",
    ],
  },

  topics: [
    {
      title: "Cost-volume-profit analysis",
      body: "How price, volume and cost together decide the profit.",
    },
    {
      title: "Break-even analysis",
      body: "How many units have to sell before the fixed costs are covered.",
    },
    {
      title: "Relevant costs",
      body: "Which costs change with a decision, and which are paid either way.",
    },
    {
      title: "Budgetary control",
      body: "How to compare what was spent with what the budget allows for the volume that was made.",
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
    heading: "What I carried forward",
    paragraphs: [],
    points: [
      {
        title: "Costing a decision before it is made",
        body: "In the example above, fixed costs of 1,200 and 20 left from each unit put break-even at 60 units.",
      },
      {
        title: "Not all costs matter equally",
        body: "Overhead that is paid either way says nothing about whether to make a part or buy it.",
      },
      {
        title: "A budget has to move with the volume",
        body: "A budget for 100 units is the wrong yardstick for a month that made 80. The fair comparison is a budget for 80.",
      },
    ],
  },

  headings: {
    topics: { label: "Key concepts", heading: "Four tools from the course" },
  },
};
