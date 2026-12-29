import type { CourseData } from "@/lib/course-schema";

/**
 * MGSC 2301, moved out of src/app/coursework/mgsc2301/page.tsx. Its layout had
 * no description, so `metaDescription` repeats the summary, which is what the
 * route falls back to. It is spelled out only because the route reads
 * `metaDescription` off the union of every course's exact type, and `tsc`
 * rejects that while one course leaves the field out.
 *
 * Every sentence below is the page's own, with these changes:
 *   - The spending variable is total athletic department spending (the
 *     report's title says so), not football spending. The project title, the
 *     regression output's alt text and the "Largest Athletic Budget" metric now say athletic or athletic
 *     department spending.
 *   - Labels, link text and document titles are in sentence case, and
 *     negative figures use a true minus sign.
 *   - "What the data revealed" is the project's findings. Each card's large
 *     figures and its footer line are joined into one body.
 *   - "What the analysis actually means" (two paragraphs, the second one the
 *     report's own limit) is the project's result, joined into one string.
 *   - The three image sections are one gallery under the first one's heading.
 *     The scatterplot and the regression output carry their old section
 *     headings as titles.
 *   - The "Full project report" intro line describes the report.
 *   - The page had no button on the project. "View the final report" links the
 *     report that its own section showed in full.
 *   - Three labels in "Course deliverables and outputs" (Regression Analysis,
 *     Statistical Evidence, Research Findings) were not links and named no
 *     file. They are left out.
 *
 * v5.23: general sentences are replaced with facts from the report and the syllabus, and the "Project highlights" note and
 * its four callouts are gone: they repeated the project above them.
 *
 * No exhibit: the page prints the statistics but not the 70 data points, and
 * the scatterplot and regression output are already images.
 */
export const mgsc2301 = {
  slug: "mgsc2301",
  code: "MGSC 2301",
  title: "Business Statistics",
  term: "summer-i-2026",
  institution: "Northeastern University",

  metaDescription:
    "Statistics from averages to regression, with a team study of spending and standings in SEC football.",
  summary:
    "Statistics from averages to regression, with a team study of spending and standings in SEC football.",

  about: {
    heading: "How the course ran",
    paragraphs: [
      "MGSC 2301 ran online in 14 modules: descriptive statistics, probability, the normal distribution, sampling, confidence intervals, hypothesis tests, and simple and multiple regression.",
      "There was weekly homework, three proctored exams, and a team project in four stages. We wrote up the question, collected the data, described it with histograms and boxplots, and then ran the regression in SPSS.",
    ],
  },

  skills: [
    "Regression Analysis",
    "ANOVA",
    "Hypothesis Testing",
    "SPSS",
    "Statistical Inference",
  ],

  featured: {
    id: "sec-spending",
    title: "SEC Football Spending vs. Performance Analysis",
    badge: "Final Project",
    headline: "Can money buy wins in SEC football?",
    situation: [
      "Our team of four investigated whether athletic department spending predicts final SEC football standings. Using all 70 SEC football program-seasons from 2020 to 2024, we ran a simple linear regression of final standing on total athletic spending.",
    ],
    role: [],
    keyNumbers: [
      { value: "8.7%", label: "of the variance in standings explained (R²\u00a0=\u00a00.0874)" },
      { value: "0.013", label: "p-value of the slope" },
      { value: "70", label: "program-seasons" },
      { value: "$285.36M", label: "largest athletic department spending" },
    ],
    result:
      "Spending has a statistically significant link with the final standings, but a weak one: it explains 8.7% of the variation. The report names two limits. Spending covers the whole athletic department, not football alone, and final standing is a rank from 1 to 14, while linear regression assumes a continuous outcome.",
    links: [{ label: "View the final report", deliverable: "final-report" }],
  },

  deliverables: [
    {
      id: "final-report",
      title: "Final report",
      description:
        "The full analysis: the data, the model, both significance tests, and the limits.",
      href: "/documents/mgsc2301-sec-regression-project.pdf",
      kind: "report",
      authorship: "mine",
      pages: 19,
      sizeBytes: 1200682,
    },
    {
      id: "syllabus",
      title: "Course syllabus",
      href: "/documents/mgsc2301-syllabus.pdf",
      kind: "syllabus",
      authorship: "instructor",
      pages: 7,
      sizeBytes: 762992,
    },
  ],

  gallery: [
    {
      src: "/images/coursework/mgsc2301/mgsc2301-histogram-spending.png",
      size: [1248, 764],
      alt: "Histogram of SEC standings distribution",
      caption: "How the final standings are spread, in four groups.",
    },
    {
      src: "/images/coursework/mgsc2301/mgsc2301-boxplot-spending.png",
      size: [1246, 760],
      alt: "Boxplot of SEC standings variability",
      caption:
        "The same standings as a boxplot, from 1st to 14th.",
    },
    {
      src: "/images/coursework/mgsc2301/mgsc2301-scatterplot.png",
      size: [1246, 754],
      title: "Spending against standing",
      alt: "Scatterplot of athletic spending vs SEC standings with regression line",
      caption:
        "Each dot is one team in one season. The line slopes toward 1st place as spending grows.",
    },
    {
      src: "/images/coursework/mgsc2301/mgsc2301-regression-output.png",
      size: [1660, 1016],
      title: "The regression output",
      alt: "SPSS regression output for SEC athletic spending analysis",
      caption: "The model’s table from SPSS: R², both tests, and the coefficients.",
    },
  ],

  refs: { instructors: "mgsc2301", team: "mgsc2301" },

  reflection: {
    heading: "What the numbers say, and what they leave open",
    paragraphs: [],
    points: [
      {
        title: "Significant and small at once",
        body: "The slope passes its test (p = 0.013), and spending still explains only 8.7% of the differences in standing.",
      },
      {
        title: "The sign takes a second look",
        body: "The slope is negative because 1st place is the best finish: more spending goes with a lower number.",
      },
      {
        title: "The outcome is a rank",
        body: "Standing runs from 1 to 14, and linear regression expects a continuous variable. Our report names that as a limit.",
      },
    ],
  },

  headings: {
    gallery: { label: "Exploratory analysis", heading: "The data and the model" },
    documents: { heading: "The report" },
  },

} satisfies CourseData;
