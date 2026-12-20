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
 * The twelve writing principles are `topics`. The embed section takes its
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
    "First-Year Writing coursework covering professional communication, digital storytelling, rhetorical analysis, and an interactive Knight Lab StoryMap on how Boston's sports spaces shape the city's identity.",
  summary:
    "Developing professional communication through storytelling, rhetoric, research, digital media, and audience-focused writing.",
  tags: [
    "Professional Writing",
    "Digital Storytelling",
    "Rhetorical Analysis",
    "Research",
    "Communication",
  ],

  about: {
    heading: "Writing beyond the classroom.",
    paragraphs: [
      "ENGW 1111 introduced writing as a process of communication rather than simply producing essays. Throughout the semester I developed skills in rhetorical analysis, audience awareness, storytelling, revision, and research-based writing while learning how effective communication changes depending on purpose and audience.",
      "The mid-course Knight Lab StoryMap project pushed that work further, combining research, historical analysis, and multimedia storytelling into one interactive narrative about how Boston's sports spaces shape the city's identity. Building the project taught me that strong writing extends beyond the page into digital environments where readers explore ideas through maps, images, and place-based narrative.",
    ],
  },

  topics: [
    {
      title: "Clear communication",
      body: "Write clearly and efficiently without unnecessary complexity.",
    },
    {
      title: "Audience awareness",
      body: "Adapt writing style for different readers and purposes.",
    },
    {
      title: "Storytelling",
      body: "Use narrative to communicate ideas effectively.",
    },
    {
      title: "Persuasion",
      body: "Apply rhetorical strategies to strengthen arguments.",
    },
    {
      title: "Research",
      body: "Locate and integrate credible academic sources.",
    },
    {
      title: "Revision",
      body: "Improve organization and clarity through iterative editing.",
    },
    {
      title: "Critical reading",
      body: "Analyze author intent and rhetorical choices.",
    },
    {
      title: "Organization",
      body: "Structure ideas logically from introduction to conclusion.",
    },
    {
      title: "Professional tone",
      body: "Communicate appropriately in academic and workplace settings.",
    },
    {
      title: "Grammar",
      body: "Strengthen clarity through careful editing.",
    },
    {
      title: "Collaboration",
      body: "Provide and incorporate constructive peer feedback.",
    },
    {
      title: "Confidence",
      body: "Present ideas effectively in both written and spoken communication.",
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
    title: "More Than a Game: How Sports Spaces Shape Boston's Identity",
    badge: "Knight Lab StoryMap",
    headline: "Boston, mapped through its sports venues.",
    situation: [
      "This interactive StoryMap has six sites: Fenway Park, TD Garden, Matthews Arena, the Huntington Avenue Grounds, the Boston Marathon finish line, and Boston Garden. It explores how these places have shaped Boston's identity, neighborhoods, history, and culture. Built using Knight Lab StoryMap, the project combines research, writing, geography, historical analysis, and multimedia storytelling into one interactive experience.",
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
    heading: "Communication as a technical skill.",
    paragraphs: [
      "Building the StoryMap changed how I think about writing for digital audiences. Rather than delivering a single linear essay, I had to organize a long-form narrative across slides, maps, and media, deciding what readers see first, how geography anchors each argument, and how visual storytelling keeps complex ideas accessible. Combining research with interactive storytelling forced me to think about audience engagement at every step, not just in the final draft.",
      "The project also showed me that technical writing extends into web-based environments. Communicating Boston's sports history through Knight Lab meant balancing credibility, concision, and multimedia design, skills I now carry into data reports, project documentation, and this portfolio. ENGW 1111 proved that clear communication is one of the most transferable skills I have developed at Northeastern, whether the medium is a page, a presentation, or an interactive map.",
    ],
  },

  headings: {
    topics: {
      label: "Writing principles",
      heading: "What this course taught me to do.",
    },
    gallery: { label: "Interactive StoryMap", heading: "Explore the Story." },
  },
} satisfies CourseData;
