import type { CourseData } from "@/lib/course-schema";

/**
 * DS 2500, moved out of src/app/coursework/ds2500/page.tsx and its layout.
 * Every sentence below is the page's own. The wording about enforcement
 * actions (the About paragraph, the project question, the project paragraph,
 * the Wells Fargo caption and the report description) is kept exactly as the
 * page had it, at Lokesh's request; only the question moved from title case
 * to sentence case. Link text, document and image titles are in sentence case.
 *
 * The page states no conclusion about what the complaints showed, only that
 * the conclusions stayed descriptive, so there is no action title. It does not
 * say which part of the project was Lokesh's, so `role` is empty. It had no
 * stat tiles, so there are no key numbers, and it prints no figure worth an
 * exhibit beyond the four chart images, which stay images in the gallery.
 *
 * The syllabus has no `pages`: it has 12 pages, but its page tree is split in
 * two, and the check script's page reader finds the first branch's 8.
 */
export const ds2500 = {
  slug: "ds2500",
  code: "DS 2500",
  title: "Intermediate Programming with Data",
  term: "spring-2026",

  metaDescription:
    "Data science coursework: Python, Pandas, APIs, exploratory analysis, machine learning foundations, and a team study of CFPB banking complaints.",
  summary:
    "Intermediate Python programming, APIs, exploratory data analysis, statistical modeling, machine learning foundations, and collaborative software development.",
  tags: ["Python", "Data Science", "Pandas", "APIs", "Machine Learning"],

  about: {
    heading: "The first course where the dataset was real.",
    paragraphs: [
      "DS 2500 is the second Python course for data work: object-oriented programming, pandas, plotting, APIs, statistics, and a first look at machine learning, with clustering, nearest neighbors and regression. Weekly labs and three homeworks led up to a team project.",
      "The semester’s team project analyzed consumer banking complaints using live CFPB data. We collected 35,000 records through the CFPB API and compared complaint patterns across seven banks, with enforcement actions as context. Our conclusions stayed descriptive. It was my first complete data science pipeline.",
    ],
  },

  skills: [
    "Python",
    "Pandas",
    "Matplotlib",
    "JSON APIs",
    "Data Cleaning",
    "Feature Engineering",
    "Exploratory Data Analysis",
    "Statistical Analysis",
    "Machine Learning Foundations",
    "Git Collaboration",
    "Object-Oriented Programming",
    "Research Communication",
  ],

  featured: {
    id: "banking-fraud",
    title: "Banking Fraud and Corporate Misconduct",
    badge: "Capstone Research Project",
    headline: "Banking fraud and corporate misconduct",
    question: "When regulators hit banks with huge penalties, do the same problems keep coming back?",
    situation: [
      "Using 35,000 CFPB consumer complaints collected through the CFPB API, our team compared complaint patterns across seven large banks and read them alongside public enforcement actions. The window is short, so the report makes no causal claims. The project combined API-based data collection, exploratory analysis, visualization, and summary statistics across the banks.",
    ],
    role: [],
    links: [
      { label: "View the final report", deliverable: "final-report" },
      { label: "View the presentation", deliverable: "presentation" },
    ],
  },

  deliverables: [
    {
      id: "final-report",
      title: "Final report",
      description:
        "Written report on consumer complaint patterns across seven major banks, with enforcement context.",
      href: "/documents/ds2500-banking-fraud-final-report.pdf",
      kind: "report",
      authorship: "mine",
      pages: 8,
      sizeBytes: 660390,
    },
    {
      id: "presentation",
      title: "Presentation slides",
      description:
        "The team’s slides: method, findings and conclusions.",
      href: "/documents/ds2500-banking-fraud-presentation.pdf",
      kind: "slides",
      authorship: "mine",
      pages: 8,
      sizeBytes: 552749,
    },
    {
      id: "project-spec",
      title: "Project specification",
      description:
        "Original project requirements, deliverable expectations, and grading criteria for the semester capstone.",
      href: "/documents/ds2500-project-spec.pdf",
      kind: "prompt",
      authorship: "instructor",
      pages: 6,
      sizeBytes: 521602,
    },
    {
      id: "syllabus",
      title: "Course syllabus",
      description:
        "DS 2500 syllabus covering Python programming, data analysis, machine learning, and project milestones.",
      href: "/documents/ds2500-syllabus.pdf",
      kind: "syllabus",
      authorship: "instructor",
      pages: 12,
      sizeBytes: 318972,
    },
  ],

  gallery: [
    {
      src: "/images/coursework/ds2500/ds2500-project-cover.png",
      size: [2880, 1616],
      title: "Project cover",
      alt: "Banking fraud and corporate misconduct research project cover",
      caption:
        "The first slide of the presentation.",
    },
    {
      src: "/images/coursework/ds2500/ds2500-top-complaints.png",
      size: [1794, 1056],
      title: "Top complaint categories",
      alt: "Chart of top consumer banking complaint categories",
      caption:
        "Three products make up most of the complaints: bank accounts, credit cards, and credit reports.",
    },
    {
      src: "/images/coursework/ds2500/ds2500-wells-fargo-analysis.png",
      size: [2028, 772],
      title: "Wells Fargo analysis",
      alt: "Wells Fargo complaint analysis visualization",
      caption:
        "Institution-level view of Wells Fargo complaint patterns, set against the bank’s enforcement history.",
    },
    {
      src: "/images/coursework/ds2500/ds2500-td-bank-trends.png",
      size: [2082, 948],
      title: "Complaints by month",
      alt: "Monthly complaint counts for all seven banks, May to September 2024",
      caption:
        "Complaints per month at all seven banks, May to September 2024.",
    },
  ],

  refs: { instructors: "ds2500", team: "ds2500" },

  reflection: {
    heading: "My first data science workflow from start to finish",
    paragraphs: [
      "The complaints came from a live API, a page at a time and one bank at a time. We merged them into one table of 35,000 rows before we could ask it anything.",
      "The four of us split the rest, kept the code in Git, and wrote one report from it. I worked on the analysis and the code.",
    ],
  },

  headings: {
    gallery: { heading: "Visuals from the capstone analysis." },
    documents: { heading: "Reports, slides, and course files." },
  },
} satisfies CourseData;
