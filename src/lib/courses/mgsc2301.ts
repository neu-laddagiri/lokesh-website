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
 *     regression output's alt text, the report preview's title and the
 *     "Largest Athletic Budget" metric now say athletic or athletic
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
 *   - The "Full project report" intro line describes the report, and its PDF
 *     reader is a full-size embed.
 *   - The page had no button on the project. "View the final report" links the
 *     report that its own section showed in full.
 *   - Three labels in "Course deliverables and outputs" (Regression Analysis,
 *     Statistical Evidence, Research Findings) were not links and named no
 *     file. They are left out.
 *
 * Two parts have no field, so they are `extras`: the "Project Highlights"
 * list (team activities, so not `role`) is a note, its six lines joined as
 * sentences, and the "Key Findings" panel is four callouts with the page's
 * positive and caution tones.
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
    "Understanding data through statistical analysis, hypothesis testing, and predictive modeling.",
  summary:
    "Understanding data through statistical analysis, hypothesis testing, and predictive modeling.",

  about: {
    heading: "Foundations of data-driven decision making.",
    paragraphs: [
      "MGSC 2301 introduced the statistical methods that underpin modern business analytics, from descriptive summaries and probability distributions to inferential techniques used in real-world decision-making. The course emphasized both conceptual understanding and hands-on application through SPSS.",
      "Across online lessons, weekly homework, three proctored exams, and a team regression project, I developed the ability to formulate hypotheses, select appropriate tests, interpret results with confidence, and communicate findings clearly to non-technical audiences.",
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
    title: "SEC Athletic Spending vs. Performance Analysis",
    badge: "Final Project",
    headline: "Can money buy wins in SEC football?",
    situation: [
      "Our team of four investigated whether athletic department spending predicts final SEC football standings. Using all 70 SEC football program-seasons from 2020 to 2024, we ran a simple linear regression of final standing on total athletic spending.",
    ],
    role: [],
    keyNumbers: [
      { value: "70", label: "Program seasons" },
      { value: "$285.36M", label: "Largest athletic department spending" },
      { value: "0.0874", label: "R²" },
      { value: "0.0130", label: "P-value" },
    ],
    findings: [
      {
        title: "Statistically significant",
        body: "t = −2.55, p = .013. Reject H₀.",
      },
      {
        title: "Weak predictive power",
        body: "R² = 8.74%. Most variation remains unexplained by spending alone.",
      },
      {
        title: "Real-world insight",
        body: "Money helps performance, but coaching, recruiting, facilities, and program culture remain critical factors.",
      },
    ],
    result:
      "Although spending showed a statistically significant relationship with SEC performance, the low R² value indicates that financial investment alone does not explain success. Factors such as recruiting quality, coaching effectiveness, player development, team culture, and institutional support likely play a much larger role in determining outcomes. The analysis demonstrates that money matters, but it is only one piece of a much larger competitive equation. One limit our report states: final standing is an ordinal variable (a rank from 1 to 14), while linear regression assumes a continuous one. The linear fit is a first pass, not the last word.",
    links: [{ label: "View the final report", deliverable: "final-report" }],
  },

  deliverables: [
    {
      id: "final-report",
      title: "Final report",
      description:
        "Scroll through the complete regression analysis, from data exploration and model specification to hypothesis testing and business insights.",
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
      alt: "Histogram of SEC standings distribution",
      caption: "Distribution of SEC standings across all observations.",
    },
    {
      src: "/images/coursework/mgsc2301/mgsc2301-boxplot-spending.png",
      alt: "Boxplot of SEC standings variability",
      caption:
        "Boxplot showing spread, quartiles, and variability within SEC standings.",
    },
    {
      src: "/images/coursework/mgsc2301/mgsc2301-scatterplot.png",
      title: "Regression analysis",
      alt: "Scatterplot of athletic spending vs SEC standings with regression line",
      caption:
        "Scatterplot showing the relationship between athletic spending and final SEC standings with regression trendline.",
    },
    {
      src: "/images/coursework/mgsc2301/mgsc2301-regression-output.png",
      title: "Statistical evidence",
      alt: "SPSS regression output for SEC athletic spending analysis",
      caption: "Regression model output from SPSS.",
    },
  ],

  embeds: [
    {
      kind: "pdf",
      deliverable: "final-report",
      title: "SEC Athletic Spending vs. Performance Analysis Report",
      size: "full",
    },
  ],

  refs: { instructors: "mgsc2301", team: "mgsc2301" },

  reflection: {
    heading: "What I carried forward from this course.",
    paragraphs: [],
    points: [
      {
        title: "Data tells a story. Statistics proves it.",
        body: "Statistical analysis transforms observations into evidence-based conclusions.",
      },
      {
        title: "Models are only as good as their assumptions.",
        body: "Understanding limitations is just as important as interpreting results.",
      },
      {
        title: "Significance does not equal importance.",
        body: "A relationship can be statistically significant while still having limited practical predictive power.",
      },
    ],
  },

  headings: {
    gallery: { label: "Exploratory analysis", heading: "Exploring the data." },
    documents: { heading: "Course deliverables and outputs." },
  },

  extras: [
    {
      kind: "note",
      title: "Project highlights",
      body: "Team of four analyzed 70 SEC program-seasons. Evaluated athletic department spending from 2020 to 2024. Built and interpreted a simple linear regression model. Conducted hypothesis testing using t and F statistics. Assessed statistical significance and model fit. Generated business and sports management insights.",
    },
    {
      kind: "callout",
      tone: "positive",
      title: "Statistically significant relationship",
      value: "p = 0.013",
    },
    {
      kind: "callout",
      tone: "positive",
      title: "Reject null hypothesis",
      value: "t = −2.5517",
    },
    {
      kind: "callout",
      tone: "positive",
      title: "Spending has measurable impact",
      body: "Higher spending is associated with improved SEC standings.",
    },
    {
      kind: "callout",
      tone: "caution",
      title: "Limited predictive power",
      value: "R² = 0.0874",
      body: "Spending explains only a small portion of team performance variation.",
    },
  ],
} satisfies CourseData;
