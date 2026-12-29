import type { CourseData } from "@/lib/course-schema";
import {
  HONR1102_STORYMAP_EMBED_URL,
  HONR1102_STORYMAP_PUBLIC_URL,
} from "@/lib/honr1102-storymap";

/**
 * HONR 1102, moved out of src/app/coursework/honr1102/page.tsx. Every sentence
 * below is the page's own.
 *
 * The StoryMap is the featured project. It is solo work with no conclusion
 * worded on the page, so there is no team, no action title and no `role`
 * list. The page's "Assignment Overview" (an intro line and three components)
 * describes the parts of that project, so the intro is a `situation`
 * paragraph and the components are `facets`.
 *
 * The StoryMap itself is a `storymap` embed; its URLs stay in
 * honr1102-storymap.ts, and the two are the same address today. The old
 * page's fullscreen modal and launch buttons are template behaviour, not data.
 * HONR 1102 has no gallery, so the gallery wording titles the embed section,
 * which is where the template reads it. The reflection essay has no Documents
 * card on the old page, so its preview caption is its description, and its
 * section heading titles the Documents section.
 *
 * The project's badge is the page's own "capstone project"; the old badge,
 * "Honors StoryMap Capstone", repeated the project's name.
 *
 * v5.23: general sentences are replaced with facts from the StoryMap and the essay, and two headings that GBST 1012 has word
 * for word are this course's own again.
 */
export const honr1102 = {
  slug: "honr1102",
  code: "HONR 1102",
  title: "Honors Discovery",
  term: "fall-2025",

  metaDescription:
    "Honors Discovery: global citizenship, systems thinking, community engagement, and an interactive StoryMap on youth mental health and digital access.",
  summary:
    "The first-year seminar of the Honors Program: your own story, one problem you choose, and an interactive map of both.",
  tags: [
    "Honors Program",
    "Leadership",
    "Community Engagement",
    "Storytelling",
    "Systems Thinking",
  ],

  about: {
    heading: "Start with your own story",
    paragraphs: [
      "Honors Discovery is the first-year seminar of the John Martinson Honors Program. Everyone starts with their own story and values, picks one problem to work on, and builds a StoryMap about it in three parts over the semester.",
      "I chose youth mental health and digital access to care. Around the map came source annotations, a group presentation on an Honors resource, a scenario worked through with my cohort, and a comparison of cultural styles with GlobeSmart.",
    ],
  },

  skills: [
    "Self-Exploration & Values",
    "Impact Area Research",
    "Knight Lab StoryMap",
    "Interdisciplinary Collaboration",
    "Source Evaluation",
    "Asset-Based Community Development",
    "Place-Based Storytelling",
    "Reflection Journaling",
    "Stakeholder Analysis",
    "Global Citizenship",
    "Professional Networking",
    "Scholarly Attribution",
  ],

  featured: {
    id: "honors-storymap",
    title: "Interactive Honors StoryMap",
    badge: "Capstone project",
    headline: "Youth mental health, mapped place by place",
    situation: [
      "My StoryMap has three parts. The first is about the places that shaped me, from Weymouth and Milford to Northeastern. The second is the impact area, youth mental health and digital access, at Boston Children’s Hospital, The Home for Little Wanderers, and Minding Your Mind. The third maps organizations the public can support: JED, Crisis Text Line, and the Digital Wellness Lab.",
    ],
    role: [],
    facets: [
      {
        title: "Personal biography",
        body: "The places that shaped me, from Weymouth and Milford to Northeastern.",
      },
      {
        title: "Exploring an impact area",
        body: "Youth mental health and digital access, shown at the places it affects.",
      },
      {
        title: "Organizations creating change",
        body: "Who works on it, how their fields combine, and how the public can help.",
      },
    ],
    links: [
      { label: "Open the StoryMap", href: HONR1102_STORYMAP_PUBLIC_URL },
      { label: "View the reflection essay", deliverable: "reflection-essay" },
    ],
  },

  deliverables: [
    {
      id: "reflection-essay",
      title: "Reflection essay",
      description:
        "How the StoryMap changed my view of youth mental health and digital access, and what I want to find out next.",
      href: "/documents/honr1102-reflection-essay.pdf",
      kind: "report",
      authorship: "mine",
      pages: 4,
      sizeBytes: 80622,
    },
    {
      id: "syllabus",
      title: "HONR 1102 syllabus",
      href: "/documents/honr1102-syllabus.pdf",
      kind: "syllabus",
      authorship: "instructor",
      pages: 8,
      sizeBytes: 1258295,
    },
  ],

  embeds: [
    {
      kind: "storymap",
      title: "HONR 1102 Interactive Honors StoryMap",
      src: HONR1102_STORYMAP_EMBED_URL,
      publicUrl: HONR1102_STORYMAP_PUBLIC_URL,
    },
  ],

  refs: { instructors: "honr1102" },

  reflection: {
    heading: "What the map changed for me",
    paragraphs: [
      "The StoryMap tied a broad interest to real places. I mapped organizations and the places I know, from Weymouth and Milford to Boston and Northeastern, and saw that digital access takes more than a phone or Wi-Fi. It depends on schools, counselors, parents and organizations that stand behind the tools.",
      "It left me with questions I want to keep asking: how schools decide which digital tools to use, how young people’s data stays private, and what makes sure the tools reach the students who need them most.",
    ],
  },

  headings: {
    gallery: { label: "Interactive StoryMap", heading: "Open the StoryMap" },
    documents: { label: "Reflection essay", heading: "The reflection essay" },
  },
} satisfies CourseData;
