import type { CourseData } from "@/lib/course-schema";

/**
 * CS 1200, moved out of src/app/coursework/cs1200/page.tsx. Every sentence
 * below is the page's own.
 *
 * The page has no featured project and no conclusion, so neither is set. Its
 * two project cards are `work` items, and the screenshot inside each card is a
 * gallery image. The GitHub screenshot keeps the page's lightbox alt text,
 * because the inline one described a code-editor frame the template does not
 * draw. The hero chip "CS 1200" is left out, since the hero already shows the
 * code twice.
 *
 * "Course Highlights" is `topics`, as the template plan expected. Its two
 * paragraphs need short titles, taken from their own words, and its ten
 * highlights become one topic, listed in a single line, because a topic holds
 * one body and no list.
 */
export const cs1200 = {
  slug: "cs1200",
  code: "CS 1200",
  title: "First Year Seminar",
  term: "fall-2025",

  metaDescription:
    "Khoury College first-year seminar covering Git, GitHub, version control, developer collaboration, Khoury Odyssey, and the foundations of professional software engineering.",
  summary:
    "A first-year seminar on Northeastern and Khoury resources, degree and co-op planning, self-paced Odyssey droplets, and a GitHub submission.",
  tags: ["Khoury College", "Git", "GitHub", "Khoury Odyssey"],

  about: {
    heading: "Where the Git habit started",
    paragraphs: [
      "CS 1200 is the first-year seminar for students entering Khoury and Northeastern. It covered campus resources, degree planning with NUpath and the degree audit, co-op basics, and Spring 2026 registration, alongside self-paced Odyssey droplets.",
      "For the Version Control droplet I made a GitHub profile and a public repository, and opened and merged a pull request in it.",
    ],
  },

  topics: [
    {
      title: "Online and asynchronous",
      body: "CS 1200 is an online, asynchronous first-year seminar with three required campus resource commitments: a Mentor TA workshop, a one-on-one meeting with the Mentor TA, and the Up2Us Bystander Intervention session.",
    },
    {
      title: "Weekly modules",
      body: "The weekly modules covered logistics, involvement and campus resources, academic planning, the Domains Trial, experiential education, and registration, with Odyssey droplets alongside. There was no final exam.",
    },
    {
      title: "Course highlights",
      body: "Northeastern resources; Involvement Safari; NUpath and degree audit; Domains Trial videos; Co-op in the first year; Khoury Odyssey droplets; Git and GitHub; Spring 2026 registration; Up2Us Bystander Intervention; Mentor TA workshop and 1-on-1.",
    },
  ],

  skills: [
    "Git",
    "GitHub",
    "Version Control",
    "Markdown",
    "Degree Planning",
    "Course Registration",
    "Co-op Basics",
    "Campus Resources",
    "Khoury Odyssey",
  ],

  work: [
    {
      id: "khoury-odyssey",
      kind: "assignment",
      title: "Khoury Odyssey Learning Platform",
      badge: "Khoury Odyssey",
      description:
        "Odyssey droplets are short, self-paced online modules. I completed How to Computer, Internet Basics, Version Control, and two droplets each from the Level 1 and Level 2 playlists. Topics in the course included:",
      highlights: [
        "How to Computer",
        "Internet Basics",
        "Version Control",
        "Intro to Algorithms",
        "Intro to the Data Science Process",
        "Intro to Threat Modeling and Social Engineering",
        "Web Development",
      ],
    },
    {
      id: "github-profile",
      kind: "assignment",
      title: "GitHub Profile README",
      badge: "GitHub",
      description:
        "For the Version Control droplet I submitted a personal GitHub profile and a public repository named after my username, which GitHub shows as the profile README. In that repository I opened and merged one pull request, which added a resume file on a separate branch.",
    },
  ],

  deliverables: [
    {
      id: "syllabus",
      title: "CS 1200 syllabus",
      description: "Fall 2025 syllabus for the Khoury first-year seminar.",
      href: "/documents/cs1200-syllabus.pdf",
      kind: "syllabus",
      authorship: "instructor",
      pages: 6,
      sizeBytes: 188486,
    },
  ],

  gallery: [
    {
      src: "/images/coursework/cs1200/cs1200-khoury-odyssey.png",
      size: [2854, 1584],
      alt: "Khoury Odyssey learning platform interface",
      title: "Khoury Odyssey Learning Platform",
      caption:
        "Khoury Odyssey droplets, including Internet Basics, Version Control, algorithms, and the data science process.",
      orientation: "landscape",
    },
    {
      src: "/images/coursework/cs1200/cs1200-github-profile.jpeg",
      size: [2880, 13584],
      alt: "GitHub profile README screenshot",
      title: "GitHub Profile README",
      caption: "Profile README from the Version Control droplet submission.",
      orientation: "landscape",
    },
  ],

  refs: { instructors: "cs1200" },

  reflection: {
    heading: "What stuck from the course",
    paragraphs: [
      "The Version Control droplet is where I opened my first pull request on GitHub, on the repository I submitted for the course.",
      "Most of the course was not code. It was learning what Northeastern and Khoury offer, how my degree and co-op fit together, and how to register for the next semester.",
    ],
  },

  headings: {
    topics: { label: "Course highlights", heading: "What the course covered" },
    work: { label: "Projects", heading: "Odyssey droplets and a GitHub submission" },
    documents: { heading: "Course files and deliverables" },
  },
} satisfies CourseData;
