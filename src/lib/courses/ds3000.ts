import type { CourseData } from "@/lib/course-schema";

/**
 * DS 3000, moved out of src/app/coursework/ds3000/page.tsx. Every sentence
 * below is the page's own. The page has no reflection section, so this course
 * has none. The page also has no sentence worded as a conclusion heading, so
 * the action title condenses its closing paragraph ("The honest reading is...").
 *
 * The four exhibits restate figures the page already prints in prose (2.23 and
 * 1.97 yellow cards, the two intervals, the three test errors). They add no
 * number the page does not state.
 */
export const ds3000 = {
  slug: "ds3000",
  code: "DS 3000",
  title: "Mathematical Foundations of Artificial Intelligence",
  term: "fall-2026",

  metaDescription:
    "Python data science coursework: NumPy, Pandas, and regression from first principles, applied to whether Premier League referees favor the home team across all 380 matches of the 2024-25 season.",
  summary:
    "An online Python data science course: data wrangling, linear algebra, experimental design, statistical modeling, and machine learning.",
  tags: ["Python", "NumPy", "Pandas", "Regression", "scikit-learn"],

  about: {
    heading: "Regression from first principles.",
    paragraphs: [
      "The catalog lists DS 3000 as Mathematical Foundations of Artificial Intelligence. The course itself ran as Foundations of Data Science, taught in Python with NumPy, pandas, Matplotlib, and scikit-learn. It was online and asynchronous, built from Canvas modules, weekly assignments, four homeworks, and a three-stage group project.",
      "The project asked whether Premier League referees favor the home team. We pulled a full season from a JSON API, coded one regression by hand with the normal equations in NumPy, and checked it against a Poisson regression in scikit-learn.",
    ],
  },

  topics: [
    {
      title: "Data wrangling",
      body: "Ingesting text, NumPy, pandas, web, and API data, exploratory analysis, missing data, transformation, and visualization with Matplotlib and seaborn.",
    },
    {
      title: "Linear algebra",
      body: "Vectors, norms, span, matrices, determinants, eigenvalues and eigenvectors, SVD, and gradient descent.",
    },
    {
      title: "Experimental design",
      body: "Hypothesis testing, type I and II errors, correlation, descriptive statistics, and outliers.",
    },
    {
      title: "Statistical modeling",
      body: "Linear regression, predictions and evaluation, and logistic regression.",
    },
    {
      title: "Machine learning",
      body: "k-nearest neighbors, decision trees, random forests, SVM, naive Bayes, clustering, dimensionality reduction, and model validation.",
    },
    {
      title: "Ethics",
      body: "Ethics in data, history of AI, bias and fairness in machine learning, and AI governance.",
    },
  ],

  skills: [
    "Python",
    "NumPy",
    "Pandas",
    "Matplotlib and seaborn",
    "JSON APIs",
    "Linear Algebra",
    "Hypothesis Testing",
    "Linear Regression",
    "Poisson Regression",
    "Bootstrap and Permutation Tests",
    "k-NN, SVM, and Random Forests",
    "Data Ethics",
  ],

  featured: {
    id: "referee-study",
    title: "Premier League Referee Study",
    badge: "Team Project",
    headline: "Do Premier League referees favor the home team?",
    question:
      "At equal fouls, possession, and halftime score, do away teams get more yellow cards?",
    actionTitle:
      "Home teams got slightly fewer cards, but one season does not prove a bias",
    situation: [
      "We collected every match of the 2024-25 Premier League from the API-Football v3 JSON API and flattened it into three tables: matches, team statistics, and card events. A raw first look showed away teams at 2.23 yellow cards per match against 1.97 for home teams. The models test whether that gap survives once fouls, possession, and the halftime score are held fixed.",
    ],
    role: [
      "My proposal was chosen as the group project.",
      "I built the data pipeline.",
      "I built the shared final notebook (Parts A and B, Model 1).",
      "I built the reproducibility setup of raw data, README, and requirements.",
      "I built the Method section of the report.",
    ],
    result:
      "The honest reading is that the data leans toward home teams getting slightly fewer cards, but both intervals include zero, so one season does not prove a bias. The report calls this a pattern worth tracking over more seasons, not proof of bias, and draws conclusions about referees only as a group.",
    findings: [
      {
        title: "Model 1: linear regression, coded by hand",
        body: "At equal fouls, possession, and halftime score, home teams got about 0.14 fewer yellow cards per match. The 95% interval runs from −0.30 to +0.04, so it crosses zero.",
      },
      {
        title: "Model 2: Poisson regression, scikit-learn",
        body: "Home teams got 6.5% fewer cards (rate ratio 0.935, 95% interval 0.863 to 1.019). It lands almost exactly on Model 1 and its interval also includes no difference.",
      },
      {
        title: "Does the gap depend on the referee?",
        body: "No reliable evidence it does. A permutation test across 19 referee groups gave p = 0.35, about what chance alone would produce.",
      },
      {
        title: "How well the models predict",
        body: "On 76 held-out matches, test MSE was 1.734 (Model 1) and 1.763 (Model 2), against 1.919 for always guessing the average. R² was 0.085 and 0.069, so most of what drives bookings is not in the data.",
      },
    ],
    keyNumbers: [
      { value: "380", label: "matches, the full 2024-25 season" },
      { value: "760", label: "team-match rows" },
      { value: "1,649", label: "card events" },
      { value: "24", label: "referees" },
      { value: "20", label: "API requests" },
    ],
    exhibits: [
      {
        id: "raw-gap",
        kind: "bar",
        title: "Yellow cards per match, before any adjustment",
        caption:
          "The raw first look, before fouls, possession, and the halftime score are held fixed.",
        alt: "Away teams averaged 2.23 yellow cards per match and home teams 1.97.",
        unit: "yellow cards per match",
        series: [
          { label: "Away teams", value: 2.23 },
          { label: "Home teams", value: 1.97 },
        ],
      },
      {
        id: "model-1-interval",
        kind: "interval",
        title: "Model 1: home-team effect on yellow cards per match",
        caption: "Linear regression, coded by hand. The 95% interval crosses zero.",
        alt: "Home teams got about 0.14 fewer yellow cards per match, with a 95% interval from -0.30 to +0.04, which includes zero.",
        unit: "yellow cards per match",
        reference: 0,
        rows: [
          { label: "Home vs away", estimate: -0.14, low: -0.3, high: 0.04 },
        ],
      },
      {
        id: "model-2-interval",
        kind: "interval",
        title: "Model 2: home-team rate ratio",
        caption: "Poisson regression in scikit-learn. A ratio of 1 means no difference.",
        alt: "Home teams got cards at 0.935 times the away rate, with a 95% interval from 0.863 to 1.019, which includes 1.",
        reference: 1,
        rows: [
          { label: "Home vs away", estimate: 0.935, low: 0.863, high: 1.019 },
        ],
      },
      {
        id: "held-out-error",
        kind: "bar",
        title: "Test error on 76 held-out matches",
        alt: "Test MSE was 1.734 for Model 1 and 1.763 for Model 2, against 1.919 for always guessing the average.",
        unit: "test MSE",
        series: [
          { label: "Model 1", value: 1.734 },
          { label: "Model 2", value: 1.763 },
          { label: "Always guess the average", value: 1.919 },
        ],
      },
    ],
    links: [{ label: "View the final report", deliverable: "final-report" }],
  },

  deliverables: [
    {
      id: "final-report",
      title: "Final report",
      description:
        "Eight-page team report: question, data, both models, results, limitations, and ethics of naming real referees.",
      href: "/documents/ds3000-referee-final-report.pdf",
      kind: "report",
      authorship: "mine",
      pages: 8,
      sizeBytes: 567797,
    },
  ],

  refs: { instructors: "ds3000", team: "ds3000" },

  headings: {
    documents: { heading: "The team report." },
    topics: { heading: "What the modules covered." },
  },
} satisfies CourseData;
