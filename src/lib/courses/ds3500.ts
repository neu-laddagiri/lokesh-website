import type { CourseData } from "@/lib/course-schema";

/**
 * DS 3500, moved out of src/app/coursework/ds3500/page.tsx. Every sentence
 * below is the page's own. The project paragraph that names Lokesh's part is
 * split: its first sentence stays with the situation, its two "I" sentences
 * are the role bullets (the second loses its "also"). In house style,
 * headings drop their closing periods.
 *
 * Vibe Check is a tool, not a study, so the page states no conclusion and
 * there is no `actionTitle` or `result`. No exhibit either: the only series
 * the page prints for the project is 114,000 rows to 89,740 unique songs,
 * which the key numbers already show, and the data inventory asks for the
 * removed rows to be confirmed before that is drawn as a cleaning funnel.
 * The 51 test functions match the team repo.
 *
 * The three prototypes are `work` items. Each card's result line and test
 * count are its highlights, in the page's words. The team repo button is the
 * featured project's link. The page links no documents.
 */
export const ds3500 = {
  slug: "ds3500",
  code: "DS 3500",
  title: "Advanced Programming with Data",
  term: "fall-2026",

  metaDescription:
    "Software engineering for data work: a command-line pipeline, a FastAPI service, SQLite with a cache, and Vibe Check, a team Spotify genre explorer with 51 tests.",
  summary:
    "Software engineering for data work: Git workflow, config-driven cleaning pipelines, FastAPI services, SQLite storage, caching, and a team visualization project.",
  tags: ["Python", "FastAPI", "SQLite", "Caching", "Testing"],

  about: {
    heading: "One cleaning module, three services",
    paragraphs: [
      "DS 3500 treats data work as software. The course covered Git and GitHub, command-line programs with argparse and logging, CSV, JSON, YAML, and .env files, pandas cleaning, pytest, REST APIs with FastAPI, SQL and SQLite, caching with fakeredis, and a Streamlit client.",
      "I built three mini-prototypes in sequence: a command-line data pipeline, a REST API around it, and a SQLite and cache version. Each one reused the same cleaning code. That code then went into the team project, a Spotify genre explorer called Vibe Check.",
    ],
  },

  skills: [
    "Git and GitHub Workflow",
    "Config-Driven Pipelines",
    "pandas Data Cleaning",
    "Command-Line Programs",
    "REST APIs with FastAPI",
    "SQL and SQLite",
    "Caching",
    "Testing with pytest",
    "Streamlit",
    "Logging and Error Handling",
  ],

  featured: {
    id: "vibe-check",
    title: "Vibe Check",
    badge: "Team Final Project",
    headline: "Vibe Check, a Spotify genre explorer",
    question: "What does a genre sound like, and what makes a song popular?",
    situation: [
      "Vibe Check is for music listeners and playlist makers. It answers three questions: what is the mood of a genre, how do genres compare in sound, and which audio traits go with more popular songs. The data is a Kaggle Spotify Tracks dataset.",
      "A Streamlit front end calls a FastAPI back end, which checks a cache and then queries SQLite. The load script reuses the cleaning functions from my first prototype. Errors are explicit: 422 for bad input, 404 for an unknown genre, and 503 when the database is not loaded. The team worked through pull requests with reviews.",
      "The app has three pages: Mood Map, Genre Profile, and Popularity Explorer.",
    ],
    role: [
      "I built the Popularity Explorer, which shows average popularity across 10 ranges of one audio trait, with song counts.",
      "I created the repo and project setup, wrote the data load script and the genres endpoint, and wrote the README and the home page.",
    ],
    keyNumbers: [
      { value: "114,000", label: "raw Spotify track rows" },
      { value: "89,740", label: "unique songs after cleaning" },
      { value: "114", label: "genres" },
      { value: "6", label: "API endpoints" },
      { value: "51", label: "test functions" },
      { value: "3", label: "team members" },
    ],
    links: [
      {
        label: "View on GitHub",
        href: "https://github.com/neu-laddagiri/ds3500-team24-final-project",
      },
    ],
  },

  work: [
    {
      id: "prototype-1",
      kind: "assignment",
      code: "Prototype 1",
      title: "Command-line data pipeline",
      description:
        "A config-driven pipeline with a CLI and logging, loaders for CSV, JSON, and YAML, and processing for duplicates, missing values, and outliers, organized into src/ and config/ with validation and output modules.",
      highlights: ["100 rows in, 98 after validation, 92 after cleaning", "8 test functions"],
    },
    {
      id: "prototype-2",
      kind: "assignment",
      code: "Prototype 2",
      title: "REST API around the pipeline",
      description:
        "A FastAPI app with health, upload, dataset, and process endpoints. Processing runs the same validation and cleaning code from the first prototype. It adds request-ID middleware, logging, and 400, 404, and 422 handling.",
      highlights: ["Same cleaning code, now behind an API", "3 test functions with TestClient"],
    },
    {
      id: "prototype-3",
      kind: "assignment",
      code: "Prototype 3",
      title: "SQLite storage and a cache",
      description:
        "In-memory storage replaced by a SQLite movies table, a SQL search endpoint, and a fakeredis cache on the list endpoint that is cleared after upload and processing.",
      highlights: ["20-row sample, 16 rows after processing", "4 test functions"],
    },
  ],

  deliverables: [],

  refs: { instructors: "ds3500", team: "ds3500" },

  headings: {
    work: { label: "Prototypes", heading: "Three builds on one cleaning module" },
  },
} satisfies CourseData;
