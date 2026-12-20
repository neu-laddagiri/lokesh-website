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
 * descriptions) with thumbnail embeds, and the preview heading heads the
 * documents. The badge above the title repeated the title word for word, so
 * there is no kicker. The page states no conclusion, so no action title, and
 * it does not say which part of the project was Lokesh's, so `role` is empty.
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
    "Global Learning Experience coursework covering global citizenship, intercultural communication, Hofstede cultural dimensions, and a comparative tourism research project on Seoul and New York City.",
  summary:
    "An interdisciplinary first-year seminar exploring global citizenship, intercultural communication, globalization, cultural identity, and ethical problem-solving through collaborative international research.",
  tags: [
    "Global Citizenship",
    "Intercultural Communication",
    "Research",
    "Cross-Cultural Analysis",
    "Globalization",
    "Public Speaking",
  ],

  about: {
    heading: "Developing a global perspective.",
    paragraphs: [
      "GBST 1012 approached global issues not as distant headlines, but as lived realities shaped by culture, economics, history, and power. The seminar built a foundation in global citizenship (understanding how individual choices connect to international systems) while examining how globalization accelerates the exchange of ideas, capital, and people across borders.",
      "Through intercultural communication frameworks, including Hofstede's cultural dimensions and Hall's high- and low-context theory, I learned to read cultural identity as something dynamic rather than fixed. Intercultural praxis pushed that theory into practice: reflecting on my own assumptions, listening across difference, and collaborating on interdisciplinary research that addressed real global problems (from overtourism to social justice) with the rigor and empathy the subject demands.",
    ],
  },

  skills: [
    "Global Citizenship",
    "Cultural Identity",
    "Globalization",
    "Intercultural Communication",
    "Hofstede Framework",
    "Hall's Context Theory",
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
    headline: "Tourism, norms, and perception across two global cities.",
    question:
      "How do social norms affect locals' perception of tourists in Seoul vs. New York City?",
    situation: [
      "Drawing on overtourism, globalization, stakeholder analysis, social justice, economics, history, and intercultural communication, we compared how two major global cities navigate the tension between welcoming visitors and preserving local quality of life, analyzing resident attitudes, policy responses, and the cultural norms that shape everyday interactions between hosts and guests.",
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
        "Group presentation on the two cities' histories, a Hofstede and Hall comparison, and how much say residents have in tourism decisions.",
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

  embeds: [
    {
      kind: "pdf",
      deliverable: "research-paper",
      title: "First page of the GBST tourism comparative research paper",
      size: "thumbnail",
    },
    {
      kind: "pdf",
      deliverable: "presentation",
      title: "First page of the GBST tourism group presentation",
      size: "thumbnail",
    },
  ],

  refs: { instructors: "gbst1012", team: "gbst1012" },

  reflection: {
    heading: "Seeing global issues through multiple perspectives.",
    paragraphs: [
      "GBST 1012 changed how I approach complex problems. Rather than relying on a single disciplinary lens, I learned to combine history and economics, culture and ethics, to understand global issues from multiple angles. Working in an interdisciplinary team on the Seoul and New York tourism project required analyzing stakeholder perspectives with care. Residents, businesses, policymakers, and visitors each hold legitimate but competing interests.",
      "The course strengthened my research and presentation skills while giving me practical frameworks (Hofstede, Hall, intercultural praxis) I still use when communicating across difference. That combination of analytical rigor and cultural awareness is preparing me for future work in business and data science, where understanding people, context, and global systems is just as important as the numbers.",
    ],
  },

  headings: {
    documents: {
      label: "Project preview",
      heading: "Research deliverables at a glance.",
    },
  },
} satisfies CourseData;
