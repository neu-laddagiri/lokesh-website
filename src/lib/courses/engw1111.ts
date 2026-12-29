import type { CourseData } from "@/lib/course-schema";
import {
  ENGW1111_STORYMAP_EMBED_URL,
  ENGW1111_STORYMAP_PUBLIC_URL,
} from "@/lib/engw1111-storymap";

/**
 * ENGW 1111, moved out of src/app/coursework/engw1111/page.tsx and its layout.
 * Every sentence below is the page's own. Labels, link text and titles are in
 * sentence case.
 *
 * The StoryMap is a `storymap` embed, which the template loads only when asked.
 * That retires the old page's HEAD request to Knight Lab (blocked by CORS on
 * every visit) and the launch panel it guarded, which said nothing the project
 * paragraph does not. The fullscreen modal and the "Project Overview" button
 * that scrolled down to the map were page behaviour, not content.
 *
 * v5.23: `topics` are the seven pieces of writing (the old page listed twelve general principles), and general sentences
 * are replaced with facts from the course. The embed section takes its
 * wording from the gallery copy, and this course has no gallery, so
 * `headings.gallery` holds the old "Explore the Story." heading.
 *
 * Solo coursework: no team. The page states no conclusion, so no action title.
 * The syllabus is the only published file.
 */
export const engw1111 = {
  slug: "engw1111",
  code: "ENGW 1111",
  title: "First-Year Writing",
  term: "spring-2026",
  kicker: "Writing and Communication",

  metaDescription:
    "First-year writing: professional communication, rhetorical analysis, and an interactive StoryMap on how Boston’s sports spaces shape the city’s identity.",
  summary:
    "Seven pieces of writing in three modules, from an op-ed to an interactive map of Boston’s sports sites.",
  tags: [
    "Professional Writing",
    "Digital Storytelling",
    "Rhetorical Analysis",
    "Research",
    "Communication",
  ],

  about: {
    heading: "Three modules, seven pieces",
    paragraphs: [
      "First-Year Writing ran in three modules. Ego Media was about storytelling and how people present themselves. Psychogeography was about cities and the layers of history in them. Imagined Communities was about groups and the rules they live by.",
      "The longer pieces went through drafts and peer review. Eight short writing lessons ran alongside, on things like signposting, using quotes, and sentence variety.",
    ],
  },

  topics: [
    {
      title: "Critical review",
      body: "Malcolm Butler’s goal-line interception in the Super Bowl, read as a story told in one second.",
    },
    {
      title: "Self-portrait",
      body: "A self-portrait in prose: what one photo shows of me and what it leaves out.",
    },
    {
      title: "Op-ed",
      body: "Why filming with tripods at peak hours gets in the way at the campus gym.",
    },
    {
      title: "Site analysis",
      body: "An hour in Bates Hall at the Boston Public Library, written down without opinion.",
    },
    {
      title: "StoryMap",
      body: "Six sports sites in Boston on one interactive map.",
    },
    {
      title: "Ethnography",
      body: "Students who play poker and blackjack, studied with Bourdieu’s forms of capital.",
    },
    {
      title: "Comparative essay",
      body: "The unwritten rules of pickup basketball, next to Shirley Jackson’s “The Lottery.”",
    },
  ],

  skills: [
    "Professional Writing",
    "Digital Storytelling",
    "Knight Lab StoryMap",
    "Rhetorical Analysis",
    "Audience Awareness",
    "Research Writing",
    "Multimedia Communication",
    "Critical Reading",
    "Persuasive Writing",
    "Genre Analysis",
    "Source Integration",
    "Revision & Editing",
  ],

  featured: {
    id: "more-than-a-game",
    title: "More Than a Game: How Sports Spaces Shape Boston’s Identity",
    badge: "Knight Lab StoryMap",
    headline: "Boston, mapped through its sports venues",
    situation: [
      "This interactive StoryMap has six sites: Fenway Park, TD Garden, Matthews Arena, the Huntington Avenue Grounds, the Boston Marathon finish line, and Boston Garden. It shows how places like these became part of the city’s identity, the ones that are gone as much as the ones still standing. Each has a photo and a short text, and an introduction of about 300 words opens the map.",
    ],
    role: [],
    links: [{ label: "Launch the StoryMap", href: ENGW1111_STORYMAP_PUBLIC_URL }],
  },

  deliverables: [
    {
      id: "syllabus",
      title: "Course syllabus",
      href: "/documents/engw1111-syllabus.pdf",
      kind: "syllabus",
      authorship: "instructor",
      pages: 19,
      sizeBytes: 470919,
    },
  ],

  embeds: [
    {
      kind: "storymap",
      title: "ENGW 1111 More Than a Game StoryMap",
      src: ENGW1111_STORYMAP_EMBED_URL,
    },
  ],

  refs: { instructors: "engw1111" },

  reflection: {
    heading: "Six places, one layered city",
    paragraphs: [
      "The assignment was to teach something about Boston through six places. I took the photos of Fenway Park, TD Garden and Matthews Arena myself, and used archive photos for the other three.",
      "What ties them together is memory. Games are still played in some of these places, others are gone, and all of them are part of how people talk about Boston.",
    ],
  },

  headings: {
    topics: {
      label: "What I wrote",
      heading: "What I wrote",
    },
    gallery: { label: "Interactive StoryMap", heading: "Open the StoryMap" },
  },
} satisfies CourseData;
