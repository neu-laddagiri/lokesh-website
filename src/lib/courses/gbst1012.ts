import type { CourseData } from "@/lib/course-schema";

/**
 * GBST 1012, moved out of src/app/coursework/gbst1012/page.tsx and its layout.
 * Every sentence below is the page's own, with one cut: the project paragraph
 * opened "Our group investigated a central research question:" before the
 * question, which is now the project's `question`, so the paragraph starts
 * at "Drawing on". The team section says it was a group. Labels, link text and
 * document titles are in sentence case.
 *
 * The page's "Project Preview" showed the paper and the deck as PDF previews
 * with captions, so they are deliverables (the captions are their
 * descriptions), and the preview heading heads the documents. The badge above the title repeated the title word for word, so
 * there is no kicker. The page states no conclusion, so no action title.
 * v5.23: general sentences are replaced with facts from the paper, which names who wrote each section.
 *
 * Both team files have spaces in their names, so their hrefs are encoded. The
 * check script joins the raw href to public/ without decoding it, so it cannot
 * find these two files and skips their size and page checks. The values were
 * read from the files: 633,567 bytes and 46 pages, 1,272,240 bytes and 17.
 */
export const gbst1012 = {
  slug: "gbst1012",
  code: "GBST 1012",
  title: "Global Learning Experience",
  term: "spring-2026",

  metaDescription:
    "Global citizenship, intercultural communication, Hofstede’s cultural dimensions, and a research project comparing tourism in Seoul and New York City.",
  summary:
    "A first-year seminar on global citizenship and intercultural communication, with a group study of tourism in Seoul and New York City.",
  tags: [
    "Global Citizenship",
    "Intercultural Communication",
    "Research",
    "Cross-Cultural Analysis",
    "Globalization",
    "Public Speaking",
  ],

  about: {
    heading: "How culture shapes what people see",
    paragraphs: [
      "GBST 1012 is a first-year seminar on global citizenship and intercultural communication. Weekly readings and discussions went through cultural identity, Hofstede’s cultural dimensions, Hall’s high- and low-context cultures, single stories in the news, and Sorrells’ Intercultural Praxis Model.",
      "On my own I analyzed how a local news story was framed and wrote up an observation of one place. The big assignment was a group study of tourism.",
    ],
  },

  skills: [
    "Global Citizenship",
    "Cultural Identity",
    "Globalization",
    "Intercultural Communication",
    "Hofstede Framework",
    "Hall’s Context Theory",
    "Intercultural Praxis",
    "Stakeholder Analysis",
    "Global Research",
    "Presentation Design",
    "Team Collaboration",
    "Public Speaking",
  ],

  featured: {
    id: "seoul-nyc-tourism",
    title: "Comparing Tourism in Seoul and New York City",
    badge: "Global Learning Final Research Project",
    headline: "Tourism, norms, and perception across two global cities",
    question:
      "How do social norms affect locals’ perception of tourists in Seoul vs. New York City?",
    situation: [
      "Our group of five compared how Seoul and New York City live with tourism, through history, economics and social justice. The paper asks where the pressure comes from, who feels it, what each city did about it, and what could come next.",
    ],
    role: [],
    links: [
      { label: "Research paper", deliverable: "research-paper" },
      { label: "Presentation", deliverable: "presentation" },
    ],
  },

  deliverables: [
    {
      id: "research-paper",
      title: "Research paper",
      description:
        "Final interdisciplinary paper comparing how social norms shape local perceptions of tourists in Seoul and New York City.",
      href: "/documents/GBST%20Tourism%20Group.pdf",
      kind: "report",
      authorship: "mine",
      pages: 46,
      sizeBytes: 633567,
    },
    {
      id: "presentation",
      title: "Presentation",
      description:
        "Group presentation on the two cities’ histories, a Hofstede and Hall comparison, and how much say residents have in tourism decisions.",
      href: "/documents/Tourism%20Presentation.pdf",
      kind: "slides",
      authorship: "mine",
      pages: 17,
      sizeBytes: 1272240,
    },
    {
      id: "syllabus",
      title: "Course syllabus",
      href: "/documents/gbst1012-syllabus.pdf",
      kind: "syllabus",
      authorship: "instructor",
      pages: 9,
      sizeBytes: 438378,
    },
  ],


  refs: { instructors: "gbst1012", team: "gbst1012" },

  reflection: {
    heading: "What the two cities tried",
    paragraphs: [
      "My section of the paper compares how governments and the industry responded. In 2024 Seoul put a curfew on visitors in Bukchon Hanok Village, from 5 p.m. to 10 a.m. In New York, Local Law 18 all but banned short-term rentals without a host in the home, and Airbnb listings fell by more than 90 percent.",
      "Both worked only in part. Late nights in Bukchon got calmer, yet the number of visitors stayed high. New York’s listings fell, yet rents kept rising and hotel prices went up.",
    ],
  },

  headings: {
    documents: {
      label: "Project preview",
      heading: "The paper and the slides",
    },
  },
} satisfies CourseData;
