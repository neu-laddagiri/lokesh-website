import { courseColors } from "@/lib/course-colors";

export type CourseEntry = {
  code: string;
  title: string;
  href: string;
  description: string;
  skills: readonly string[];
  accent: string;
  courseComponents?: readonly string[];
  institution?: string;
  subtitle?: string;
  transferNote?: string;
  institutionBadge?: string;
};

export type Semester = {
  id: string;
  label: string;
  institution: string;
  location?: string;
  period?: string;
  description?: string;
  contextualBadges?: readonly string[];
  courses: readonly CourseEntry[];
};

export type NavFilter = {
  id: string;
  label: string;
};

export const navFilters: readonly NavFilter[] = [
  { id: "archive-hero", label: "All" },
  { id: "summer-full-2025", label: "Summer Full 2025" },
  { id: "fall-2025", label: "Fall 2025" },
  { id: "spring-2026", label: "Spring 2026" },
  { id: "summer-i-2026", label: "Summer I" },
  { id: "fall-2026", label: "Fall 2026" },
];

export const academicSemesters: readonly Semester[] = [
  {
    id: "summer-full-2025",
    label: "Summer Full 2025",
    institution: "Northeastern University",
    period: "May to August 2025",
    contextualBadges: ["First Semester"],
    courses: [
      {
        code: "MATH 1231",
        title: "Calculus for Business and Economics",
        href: "/coursework/math1231",
        description:
          "Derivatives, optimization, marginal analysis, and business calculus applications.",
        skills: [
          "Optimization",
          "Marginal Analysis",
          "Demand Modeling",
          "Integration",
          "Business Calculus",
        ],
        accent: courseColors.math1231.accent,
      },
    ],
  },
  {
    id: "fall-2025",
    label: "Fall 2025",
    institution: "Northeastern University",
    period: "September to December 2025",
    contextualBadges: ["Boston Campus", "Honors"],
    courses: [
      {
        code: "ACCT 1201",
        title: "Financial Accounting & Reporting",
        href: "/coursework/acct1201",
        description:
          "Financial statements, SEC filings, ratio analysis, Excel modeling, and corporate valuation.",
        skills: [
          "Financial Statements",
          "Ratio Analysis",
          "Excel Modeling",
          "SEC EDGAR",
          "Valuation",
        ],
        accent: courseColors.acct1201.accent,
      },
      {
        code: "CS 1200",
        title: "First Year Seminar",
        href: "/coursework/cs1200",
        description:
          "Developer fundamentals including Git, GitHub, and professional CS workflow.",
        skills: ["Git", "GitHub", "Version Control", "Markdown", "Dev Workflow"],
        accent: courseColors.cs1200.accent,
      },
      {
        code: "CS 1800",
        title: "Discrete Structures",
        href: "/coursework/cs1800",
        description:
          "Mathematical logic, proof writing, graph theory, combinatorics, and algorithmic analysis.",
        skills: [
          "Logic",
          "Proof Writing",
          "Graph Theory",
          "Combinatorics",
          "Big-O Analysis",
        ],
        accent: courseColors.cs1800.accent,
        courseComponents: [
          "Lecture: CS 1800",
          "Required Seminar: CS 1802",
        ],
      },
      {
        code: "ECON 1115",
        title: "Principles of Macroeconomics",
        href: "/coursework/econ1115",
        description:
          "Macroeconomic theory, fiscal policy, IMF data, and international trade analysis.",
        skills: [
          "Macro Analysis",
          "Fiscal Policy",
          "IMF Data",
          "Trade",
          "Policy Evaluation",
        ],
        accent: courseColors.econ1115.accent,
      },
      {
        code: "HONR 1102",
        title: "Honors Discovery",
        href: "/coursework/honr1102",
        description:
          "Honors seminar on leadership, community engagement, and digital storytelling.",
        skills: [
          "Leadership",
          "Storytelling",
          "Community Engagement",
          "Research",
          "Systems Thinking",
        ],
        accent: courseColors.honr1102.accent,
      },
    ],
  },
  {
    id: "spring-2026",
    label: "Spring 2026",
    institution: "Northeastern University",
    period: "January to April 2026",
    contextualBadges: ["Boston Campus", "Global Learning"],
    courses: [
      {
        code: "DS 2500",
        title: "Intermediate Programming with Data",
        href: "/coursework/ds2500",
        description:
          "Python, Pandas, APIs, data visualization, and introductory machine learning.",
        skills: ["Python", "Pandas", "APIs", "Data Viz", "Machine Learning"],
        accent: courseColors.ds2500.accent,
        courseComponents: [
          "Lecture: DS 2500",
          "Required Lab: DS 2501",
        ],
      },
      {
        code: "ENGW 1111",
        title: "First-Year Writing",
        href: "/coursework/engw1111",
        description:
          "Professional writing, rhetoric, research, and interactive digital storytelling.",
        skills: [
          "Professional Writing",
          "Digital Storytelling",
          "Rhetoric",
          "Research",
          "Communication",
        ],
        accent: courseColors.engw1111.accent,
      },
      {
        code: "FINA 2201",
        title: "Financial Management",
        href: "/coursework/fina2201",
        description:
          "Corporate finance, DCF valuation, CAPM, capital budgeting, and investment decision making.",
        skills: [
          "Corporate Finance",
          "DCF Valuation",
          "CAPM",
          "Capital Budgeting",
          "Financial Modeling",
        ],
        accent: courseColors.fina2201.accent,
      },
      {
        code: "GBST 1012",
        title: "Global Learning Experience",
        href: "/coursework/gbst1012",
        description:
          "Global citizenship, intercultural communication, and collaborative international research.",
        skills: [
          "Global Citizenship",
          "Intercultural Communication",
          "Research",
          "Globalization",
          "Ethics",
        ],
        accent: courseColors.gbst1012.accent,
      },
      {
        code: "MKTG 2201",
        title: "Marketing",
        href: "/coursework/mktg2201",
        description:
          "Marketing strategy, consumer behavior, branding, and competitive positioning.",
        skills: [
          "Market Research",
          "Consumer Behavior",
          "Branding",
          "Positioning",
          "Digital Marketing",
        ],
        accent: courseColors.mktg2201.accent,
      },
    ],
  },
  {
    id: "summer-i-2026",
    label: "Summer I 2026",
    institution: "Northeastern University + American College of Greece",
    location: "Boston, MA • Athens, Greece",
    period: "May to June 2026",
    description:
      "A combination of Northeastern coursework completed while studying abroad and courses taken directly at the American College of Greece.",
    contextualBadges: [
      "Study Abroad Experience",
      "American College of Greece",
    ],
    courses: [
      {
        code: "MGSC 2301",
        title: "Business Statistics",
        href: "/coursework/mgsc2301",
        description:
          "Regression analysis, ANOVA, hypothesis testing, and statistical inference with SPSS.",
        skills: [
          "Regression",
          "ANOVA",
          "Hypothesis Testing",
          "SPSS",
          "Inference",
        ],
        accent: courseColors.mgsc2301.accent,
        institution: "Northeastern University",
        subtitle: "Completed remotely while studying in Athens, Greece.",
      },
      {
        code: "ACCT 2301",
        // Deree's title, as on the resume. Northeastern's own title for
        // ACCT 2301 is Profit Analysis for Managers and Advisors.
        title: "Management Accounting",
        href: "/coursework/af3116",
        description:
          "Cost analysis, budgeting, variance analysis, and managerial decision support.",
        skills: [
          "Cost Analysis",
          "Budgeting",
          "Variance Analysis",
          "CVP",
          "Planning",
        ],
        accent: courseColors.af3116.accent,
        transferNote: "Completed as AF 3116",
        institutionBadge: "American College of Greece",
      },
      {
        code: "MGMT 3530",
        title: "Project Management",
        href: "/coursework/mg4057",
        description:
          "WBS, Gantt scheduling, risk management, and stakeholder engagement.",
        skills: [
          "WBS",
          "Gantt Charts",
          "Risk Management",
          "Stakeholders",
          "Planning",
        ],
        accent: courseColors.mg4057.accent,
        transferNote: "Completed as MG 4057",
        institutionBadge: "American College of Greece",
      },
    ],
  },
  {
    id: "fall-2026",
    label: "Fall 2026",
    institution: "Northeastern University",
    period: "September to December 2026",
    contextualBadges: ["Boston Campus", "Co-op Preparation"],
    courses: [
      {
        code: "CS 1210",
        title: "Professional Development for Khoury Co-op",
        href: "/coursework/cs1210",
        description:
          "Resumes, networking, interviewing, and workplace conduct, run alongside a co-op search that ended in a Verisk offer.",
        skills: [
          "Resume Writing",
          "Interviewing",
          "Networking",
          "Cover Letters",
          "Career Planning",
        ],
        accent: courseColors.cs1210.accent,
      },
      {
        code: "CS 3200",
        title: "Introduction to Databases",
        href: "/coursework/cs3200",
        description:
          "Relational modeling, SQL, normalization, and stored programs on MySQL 8, ending in a team study of fund holdings around a Fed rate hike.",
        skills: [
          "MySQL",
          "SQL",
          "ER Modeling",
          "Normalization",
          "Stored Procedures",
        ],
        accent: courseColors.cs3200.accent,
      },
      {
        code: "DS 3000",
        title: "Mathematical Foundations of Artificial Intelligence",
        href: "/coursework/ds3000",
        description:
          "NumPy, Pandas, and regression from first principles, applied to whether Premier League referees favor the home team.",
        skills: [
          "NumPy",
          "Pandas",
          "Linear Regression",
          "Poisson Regression",
          "JSON APIs",
        ],
        accent: courseColors.ds3000.accent,
      },
      {
        code: "DS 3500",
        title: "Advanced Programming with Data",
        href: "/coursework/ds3500",
        description:
          "Config-driven pipelines, FastAPI services, SQLite storage, caching, and tests, ending in a team Spotify genre explorer.",
        skills: ["FastAPI", "SQLite", "Data Pipelines", "Caching", "Testing"],
        accent: courseColors.ds3500.accent,
      },
      {
        code: "INTB 1203",
        title: "International Business and Global Social Responsibility",
        href: "/coursework/intb1203",
        description:
          "Trade, foreign investment, culture, and ethics, applied in a seven-person plan for Costco to enter Chile.",
        skills: [
          "Market Entry",
          "Financial Analysis",
          "FDI",
          "Business Ethics",
          "Global Strategy",
        ],
        accent: courseColors.intb1203.accent,
      },
    ],
  },
];
