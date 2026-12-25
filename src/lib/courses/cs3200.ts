import type { CourseData } from "@/lib/course-schema";

/**
 * CS 3200, moved out of src/app/coursework/cs3200/page.tsx. Every sentence
 * below is the page's own. The page's closing line under the project, "The bond
 * market anticipated the hike, but institutional stock portfolios mostly
 * didn't.", is the conclusion, so it becomes the action title.
 *
 * The page has no topics section as such. Its About paragraph lists them, so
 * `topics` is left out rather than split from prose.
 *
 * The proportion exhibit restates counts the page already prints (3 of 10, 4 of
 * 10, 5 pension funds, 3 of 5 hedge funds). It adds no number.
 */
export const cs3200 = {
  slug: "cs3200",
  code: "CS 3200",
  title: "Introduction to Databases",
  term: "fall-2026",

  metaDescription:
    "Database design and SQL on MySQL 8, a gene-disease research poster, and Rate Shifts, a six-person study of how ten funds moved around the September 2026 Fed rate hike.",
  summary:
    "Database design and SQL on MySQL 8: querying, ER modeling, normalization, stored programs, and a team database project.",
  tags: ["MySQL 8", "SQL", "ER Modeling", "Stored Programs", "Team Project"],

  about: {
    heading: "From a single table to a database of our own.",
    paragraphs: [
      "CS 3200 covered SQL querying with aggregation, subqueries, and joins; creating tables and importing data; conceptual and logical modeling with crow's foot ER diagrams and the MySQL Workbench EER tool; normalization and indexing; stored procedures, functions, cursors, triggers, and events; and transactions, ACID, locking, and deadlocks. We worked in MySQL Server and Workbench 8.0.",
      "The work was six homeworks and a six-person group project. The homeworks ran from a banking database setup to a gene-disease research poster to a take-home final on a theater database. The project, Rate Shifts, asked whether institutional funds saw the September 2026 Fed rate hike coming, and was built on an 11-table MySQL database.",
    ],
  },

  skills: [
    "MySQL",
    "SQL Joins and Aggregation",
    "ER and EER Modeling",
    "MySQL Workbench",
    "Normalization",
    "Stored Procedures and Functions",
    "Triggers",
    "Data Loading and Validation",
    "Git Collaboration",
    "Research Posters",
  ],

  featured: {
    id: "rate-shifts",
    title: "Rate Shifts",
    badge: "Group Database Project",
    headline: "Did institutional funds see the 2026 Fed hike coming?",
    question:
      "Did hedge funds and pension funds cut rate-sensitive stocks before the hike?",
    actionTitle:
      "The bond market anticipated the hike, but institutional stock portfolios mostly didn't.",
    situation: [
      "We tracked 10 funds, 5 hedge funds and 5 pension funds, from Q4 2025 to Q3 2026, around the Fed's September 16, 2026 rate hike. The data came from SEC 13F filings, OpenFIGI, Yahoo Finance, FRED Treasury yields, and Federal Reserve decisions. It lives in a MySQL database of 11 tables and one stored function, fund_rate_beta, holding 40 filings and 99,876 positions. A loader script validated every CSV before it was loaded, and six queries answered the research question.",
    ],
    role: [
      "My part was the schema, the rate data, and the EER diagram.",
      "I created the group's GitHub repository.",
      "I built the database and EER diagram in Workbench.",
      "I made the database backup and code archive.",
      "I presented the data and EER slide at the final presentation.",
    ],
    findings: [
      {
        body: "The bond market saw it first. The 2-year Treasury yield moved above the Fed's rate in Q2 2026, about a quarter before the September 16 hike.",
      },
      {
        body: "Most funds did not de-risk. Only 3 of 10 cut rate-sensitive weight from December to June, and 4 of 10 once price moves were removed.",
      },
      {
        body: "Hedge funds did not move first. On average they were slightly more rate-exposed before the hike, while pension funds barely moved.",
      },
      {
        body: "Around the hike, all 5 pension funds were net sellers of rate-sensitive stocks. The 5 hedge funds split 3:2, with 3 moving money in.",
      },
      {
        body: "Housing stocks and long-term bond ETFs were the most rate-sensitive holdings, not tech, and both fund types held them.",
      },
    ],
    keyNumbers: [
      {
        value: "3 of 10",
        label: "funds cut rate-sensitive weight from Dec. to June",
        n: 10,
      },
      { value: "4 of 10", label: "after removing price moves", n: 10 },
      { value: "3:2", label: "hedge funds split around the hike", n: 5 },
      { value: "11", label: "tables, plus one stored function" },
      { value: "99,876", label: "holdings in the database" },
      { value: "170,876", label: "daily prices in the database" },
    ],
    exhibits: [
      {
        id: "fund-moves",
        kind: "proportion",
        title: "How many funds moved, out of how many",
        alt: "3 of 10 funds cut rate-sensitive weight from December to June, 4 of 10 once price moves were removed. Around the hike, all 5 pension funds were net sellers and 3 of the 5 hedge funds moved money in.",
        rows: [
          {
            label: "Funds that cut rate-sensitive weight, December to June",
            count: 3,
            of: 10,
          },
          { label: "Same, after removing price moves", count: 4, of: 10 },
          {
            label: "Pension funds net selling rate-sensitive stocks around the hike",
            count: 5,
            of: 5,
          },
          {
            label: "Hedge funds moving money in around the hike",
            count: 3,
            of: 5,
          },
        ],
      },
    ],
  },

  work: [
    {
      id: "hw1",
      kind: "homework",
      code: "HW1",
      title: "Database Concepts",
      description:
        "Concept questions, three file-based challenges on messy data, and setting up a banking database in Workbench.",
    },
    {
      id: "hw2",
      kind: "homework",
      code: "HW2",
      title: "Genes and Diseases",
      description:
        "Nine SQL queries on the DisGeNET database (1,135,045 rows), plus a research poster on genetic overlap across brain disorders.",
      deliverables: ["hw2-poster"],
    },
    {
      id: "hw3",
      kind: "homework",
      code: "HW3",
      title: "Conceptual and Logical Modeling",
      description:
        "Crow's foot ER diagrams for a museum and for whale adoption, and a Twitter-style EER diagram with CREATE TABLE and INSERT statements.",
    },
    {
      id: "hw4",
      kind: "homework",
      code: "HW4",
      title: "Save the Whales",
      description:
        "Fifteen JOIN queries on a whale adoption database, and a one-slide proposal for mandatory right whale slow zones.",
    },
    {
      id: "hw5",
      kind: "homework",
      code: "HW5",
      title: "Adverse Drug Events",
      description:
        "Stored programs on a prescriptions database: a function, two procedures, and a trigger on pregnancy updates.",
    },
    {
      id: "hw6",
      kind: "homework",
      code: "HW6",
      title: "SceneSense, take-home final",
      description:
        "A theater database: eleven relationships added to a given entity model, a setup script, and five queries.",
    },
  ],

  deliverables: [
    {
      id: "hw2-poster",
      title: "HW2 Research Poster",
      description:
        "Shared Genes, Shared Drugs: how strongly supported genes overlap across eight psychiatric and neurological disorders in DisGeNET.",
      href: "/documents/cs3200-hw2-gene-disease-poster.pdf",
      kind: "poster",
      authorship: "mine",
      pages: 1,
      sizeBytes: 616620,
    },
  ],

  gallery: [
    {
      src: "/images/coursework/cs3200/cs3200-hw2-poster.png",
      size: [2400, 1350],
      title: "HW2 Research Poster",
      alt: "Research poster titled Shared Genes, Shared Drugs: Genetic Overlap Across Brain Disorders",
      caption:
        "The full poster: question, method, two figures, and conclusions on how brain disorders share genes.",
    },
    {
      src: "/images/coursework/cs3200/cs3200-hw2-fig1.png",
      size: [1300, 864],
      title: "Shared Genes by Disorder Pair",
      alt: "Triangular heat map of genes shared by each pair of eight brain disorders, with Jaccard similarity",
      caption:
        "Genes shared by each pair of eight brain disorders, with Jaccard similarity. Schizophrenia, bipolar disorder, and depression overlap most.",
    },
    {
      src: "/images/coursework/cs3200/cs3200-hw2-fig2.png",
      size: [1300, 752],
      title: "Hub Genes",
      alt: "Dot matrix of 11 hub genes linked to three or more disorders, with approved drugs",
      caption:
        "The 11 genes linked to three or more disorders; 7 of them already have approved drugs.",
    },
  ],

  refs: { instructors: "cs3200", team: "cs3200" },

  reflection: {
    heading: "What I owned in Rate Shifts.",
    paragraphs: [
      "The homeworks covered the pieces one at a time: a query, a diagram, a stored program. Rate Shifts put them together in one database. I built it and its EER diagram in MySQL Workbench, created the group's GitHub repository, and made the database backup and code archive.",
      "At the December 4 presentations I presented the opening slide and the data and EER slide. The deck reports what the data showed: only 3 of 10 funds cut rate-sensitive weight before the hike.",
    ],
  },

  headings: {
    work: { heading: "Six homeworks.", label: "Homework" },
    gallery: { heading: "The HW2 gene-disease poster." },
    documents: { heading: "Poster and course files." },
  },
} satisfies CourseData;
