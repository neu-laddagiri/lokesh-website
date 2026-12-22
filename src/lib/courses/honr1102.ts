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
 * The violet badge above the course title repeated that title ("Honors
 * Discovery"); it is kept as the `kicker`. The page's violet and red tints
 * are not carried over.
 */
export const honr1102 = {
  slug: "honr1102",
  code: "HONR 1102",
  title: "Honors Discovery",
  term: "fall-2025",
  kicker: "Honors Discovery",

  metaDescription:
    "Honors Discovery coursework covering global citizenship, systems thinking, digital storytelling, community engagement, and an interactive Knight Lab StoryMap on youth mental health and digital access.",
  summary:
    "An interdisciplinary Honors seminar exploring leadership, systems thinking, digital storytelling, community engagement, interdisciplinary research, and reflective learning.",
  tags: [
    "Honors Program",
    "Leadership",
    "Community Engagement",
    "Storytelling",
    "Systems Thinking",
  ],

  about: {
    heading: "Developing a global perspective",
    paragraphs: [
      "Honors Discovery is designed to help first-year Honors students understand how to make a socially conscious impact in the communities they inhabit. Rather than jumping straight into advocacy, the course began with self-exploration, examining personal goals, values, and lived experiences to understand what kinds of change feel authentic. From there, I selected an impact area aligned with those values and used interdisciplinary thinking to study its complexity from multiple angles.",
      "The capstone Honors StoryMap assignment asked us to translate that learning into digital storytelling: introducing ourselves as Honors students, defining our impact area, and mapping organizations creating change in real places. Along the way, coursework in Asset-Based Community Development, source evaluation, GlobeSmart cultural dimensions, and reflective journaling pushed me to engage communities with care, not as subjects to study, but as partners whose strengths should shape how research is communicated.",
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
      "My Honors StoryMap unfolds in three movements. It opens with my Honors student biography: the personal background that led me to youth mental health and digital access as an impact area. The narrative then explores that issue in depth, examining who is affected and why geography matters when access is uneven. The final section maps organizations creating change, from Boston Children's Hospital and the Digital Wellness Lab to JED, Crisis Text Line, and community programs across Massachusetts, showing how interdisciplinary teams address a challenge no single institution can solve alone.",
      "The Honors StoryMap capstone unfolded across three major components, each building on the last to move from personal narrative toward community-centered research.",
    ],
    role: [],
    facets: [
      {
        title: "Personal Biography",
        body: "Introduce who you are: the values, experiences, and locations that shape how you see the world.",
      },
      {
        title: "Exploring an Impact Area",
        body: "Define a social or environmental issue aligned with your values and examine who it affects.",
      },
      {
        title: "Organizations Creating Change",
        body: "Map the institutions, nonprofits, and community partners working to address your impact area.",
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
        "Final reflection on how the StoryMap reshaped my understanding of youth mental health, digital access, and community-based solutions.",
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
    {
      kind: "pdf",
      deliverable: "reflection-essay",
      title: "First page of the HONR 1102 Honors Discovery reflection essay",
      size: "thumbnail",
    },
  ],

  refs: { instructors: "honr1102" },

  reflection: {
    heading: "Seeing global issues through multiple perspectives",
    paragraphs: [
      "Creating the StoryMap changed how I understand youth mental health and digital access. What began as a broad interest became concrete once I chose places that mattered to me (Weymouth, Milford, Boston, and Northeastern) and mapped the organizations operating in each place. Connecting personal memories from my hometowns with community-level barriers made the issue feel less abstract and far more urgent.",
      "The project also clarified where I hope to contribute next, whether through research at the Digital Wellness Lab, data roles at organizations like JED or Crisis Text Line, or co-ops in ed-tech. It left real questions I still carry: how schools evaluate digital mental-health tools, how youth data privacy is protected, and how to ensure access reaches students who need it most. Those questions, and the interdisciplinary habits Honors Discovery built, are shaping my long-term path in data science and business administration.",
    ],
  },

  headings: {
    gallery: { label: "Interactive StoryMap", heading: "Explore the capstone project in full" },
    documents: { label: "Reflection essay", heading: "Connecting research to personal growth" },
  },
} satisfies CourseData;
