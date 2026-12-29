import type { CourseData } from "@/lib/course-schema";

/**
 * MKTG 2201, moved out of src/app/coursework/mktg2201/page.tsx.
 *
 * This page is the one that least resembles the others. It has no About,
 * Skills, Reflection or Documents section: every PDF sits inside the project it
 * belongs to. So the hero paragraph is the `summary`, the hero chips are the
 * `skills`, each project is a `work` item that names its deliverables, and the
 * twelve PDFs live once in `deliverables`.
 *
 * The page words no conclusion and no result for Spotify Match, since it is a
 * final exam presentation and not a study. `actionTitle` and `result` are
 * therefore left out, not written for it.
 */
export const mktg2201 = {
  slug: "mktg2201",
  code: "MKTG 2201",
  title: "Marketing",
  term: "spring-2026",
  school: "D’Amore-McKim School of Business",
  credits: 4,

  metaDescription:
    "Marketing coursework: strategy, consumer behavior, branding, the Spotify Match class pitch, and a semester-long competitive marketing simulation.",
  summary:
    "The first marketing course at D’Amore-McKim: slide decks on real brands, two talks, and a semester-long simulation run by a team of two.",

  skills: [
    "Market Research",
    "Consumer Behavior",
    "Segmentation",
    "Targeting",
    "Positioning",
    "SWOT Analysis",
    "Branding",
    "Product Strategy",
    "Pricing Strategy",
    "Promotion Mix",
    "Digital Marketing",
    "Distribution Strategy",
    "Marketing Simulation",
    "Presentation Design",
    "Strategic Thinking",
  ],

  stats: [
    { value: "11", label: "Course deliverables", derive: "ownDeliverables" },
    { value: "6", label: "Quarters simulated" },
    { value: "3,772", label: "Bicycles sold in the simulation" },
  ],

  featured: {
    id: "spotify-match",
    title: "Spotify Match",
    badge: "Final Exam Presentation",
    situation: [
      "My final exam presentation: a new service idea for Spotify, a music-based dating feature built into Premium.",
      "The talk covered a SWOT analysis, positioning, the product, pricing, promotion and distribution, market sizing and a launch plan, and risks, ethics, and safety.",
    ],
    role: [
      "Developed Spotify Match, a dating feature integrated into Spotify Premium that matches people by listening history.",
    ],
    facets: [
      {
        title: "Product Idea",
        body: "A dating feature inside Spotify Premium that scores compatibility from listening history.",
        icon: "product",
      },
      {
        title: "Target Market",
        body: "Single Gen Z and Millennial music lovers.",
        icon: "target",
      },
      {
        title: "Value Proposition",
        body: "Shared taste in place of curated profiles, shown as a compatibility score.",
        icon: "value",
      },
      {
        title: "Revenue Model",
        body: "Free with Premium to pull free listeners up to a paid plan, plus optional paid add-ons.",
        icon: "revenue",
      },
      {
        title: "Marketing Strategy",
        body: "Direct distribution inside the Spotify app with no new download, and a beta test before full investment.",
        icon: "strategy",
      },
      {
        title: "Innovation",
        body: "Listening data no dating app has, weighed against privacy and user-safety risks.",
        icon: "innovation",
      },
    ],
    links: [{ label: "View the presentation", deliverable: "spotify-match" }],
  },

  work: [
    {
      id: "calyx-flowers",
      kind: "case",
      title: "Calyx Flowers Case Study",
      badge: "Case Study",
      description:
        "A flower company with healthy margins and weak results. My deck traces that to catalogs mailed to rented lists, which about 1% of people answered, and aims at busy professionals who give flowers as gifts.",
      deliverables: ["calyx-case-study", "calyx-case"],
    },
    {
      id: "market-research-proposal",
      kind: "assignment",
      title: "Market Research Proposal",
      badge: "Research",
      description:
        "A plan to find out what makes Northeastern students pick Dunkin’ or Starbucks near campus: price, speed, location, taste, or atmosphere.",
      deliverables: ["dunkin-vs-starbucks"],
    },
    {
      id: "super-bowl-ad",
      kind: "assignment",
      title: "Super Bowl Advertising Analysis",
      badge: "Advertising",
      description:
        "Dunkin’s 2024 ad “The DunKings,” with Ben Affleck, Matt Damon, and Tom Brady: who it talks to, what it says, and how it fits the brand.",
      deliverables: ["super-bowl-ad"],
    },
    {
      id: "digital-marketing-audit",
      kind: "assignment",
      title: "Digital Marketing Audit",
      badge: "Digital Marketing",
      description:
        "I noted the ads I saw over 24 hours on Instagram, TikTok, YouTube, Google, and Spotify, then worked out who was targeting me and why.",
      deliverables: ["digital-marketing-audit"],
    },
    {
      id: "apple-promotion-place",
      kind: "assignment",
      title: "Apple Promotion & Place Strategy",
      badge: "Branding",
      description:
        "A five-minute talk on how Apple promotes its products and where it sells them, from keynotes to its own stores.",
      deliverables: ["apple-promotion-place"],
    },
    {
      id: "marketing-simulation",
      kind: "simulation",
      title: "Marketing Strategy Simulation",
      headline: "Six quarters running a bicycle company",
      description:
        "Chirag Daas and I ran a bicycle company for a semester, as team Scuderia AddaDaas. Each quarter we set prices, designed bikes, bought ads, and decided where to sell. We started with speed bikes in New York City, then added recreation and mountain bikes and opened stores in Rio and Amsterdam.",
      facts: [
        { label: "Duration", value: "One semester, six quarters" },
        { label: "Team", value: "Two people: Lokesh and Chirag Daas" },
      ],
      timeline: ["Market Entry", "Expansion", "Optimization", "Final Defense"],
    },
    {
      id: "simulation-summary-1",
      kind: "milestone",
      parent: "marketing-simulation",
      phase: "Market Entry",
      title: "Simulation Summary 1",
      description:
        "The first two quarters: one store in New York City, one kind of bike, 118 sold.",
      deliverables: ["simulation-summary-1"],
    },
    {
      id: "simulation-summary-2",
      kind: "milestone",
      parent: "marketing-simulation",
      phase: "Expansion",
      title: "Simulation Summary 2",
      description:
        "The middle of the game: prices, advertising, and where to grow.",
      deliverables: ["simulation-summary-2"],
    },
    {
      id: "simulation-summary-3",
      kind: "milestone",
      parent: "marketing-simulation",
      phase: "Optimization",
      title: "Simulation Summary 3",
      description: "All six quarters: 3,772 bikes sold, $3.9 million in revenue, and 15% of the market.",
      deliverables: ["simulation-summary-3"],
    },
    {
      id: "marketing-strategy-defense",
      kind: "milestone",
      parent: "marketing-simulation",
      phase: "Final Defense",
      title: "Marketing Strategy Defense",
      badge: "Final Defense",
      description:
        "We defended our decisions as a mock trial, “The People v. Scuderia AddaDaas.” The verdict: not guilty.",
      deliverables: ["defense-presentation", "defense-script"],
    },
  ],

  deliverables: [
    {
      id: "calyx-case-study",
      title: "Calyx Flowers Case Study",
      href: "/documents/mktg2201-calyx-flowers-case-study.pdf",
      kind: "slides",
      authorship: "mine",
      pages: 7,
      sizeBytes: 623415,
    },
    {
      id: "calyx-case",
      title: "Calyx Flowers Case",
      description: "The case we were given.",
      href: "/documents/mktg2201-calyx-flowers-case.pdf",
      kind: "case",
      authorship: "instructor",
      pages: 5,
      sizeBytes: 666127,
    },
    {
      id: "dunkin-vs-starbucks",
      title: "Market Research Proposal",
      href: "/documents/mktg2201-dunkin-vs-starbucks-market-research.pdf",
      kind: "slides",
      authorship: "mine",
      pages: 8,
      sizeBytes: 1203681,
    },
    {
      id: "super-bowl-ad",
      title: "Super Bowl Advertising Analysis",
      href: "/documents/mktg2201-super-bowl-ad-analysis.pdf",
      kind: "slides",
      authorship: "mine",
      pages: 7,
      sizeBytes: 1987414,
    },
    {
      id: "digital-marketing-audit",
      title: "Digital Marketing Audit",
      href: "/documents/mktg2201-digital-marketing-audit.pdf",
      kind: "slides",
      authorship: "mine",
      pages: 6,
      sizeBytes: 973649,
    },
    {
      id: "apple-promotion-place",
      title: "Apple Promotion & Place Strategy",
      href: "/documents/mktg2201-apple-promotion-and-place-strategy.pdf",
      kind: "slides",
      authorship: "mine",
      pages: 12,
      sizeBytes: 6721700,
    },
    {
      id: "spotify-match",
      title: "Spotify Match",
      href: "/documents/mktg2201-spotify-match-marketing-strategy.pdf",
      kind: "slides",
      authorship: "mine",
      pages: 21,
      sizeBytes: 1780395,
    },
    {
      id: "simulation-summary-1",
      title: "Simulation Summary 1",
      href: "/documents/mktg2201-marketing-simulation-summary-1.pdf",
      kind: "slides",
      authorship: "mine",
      pages: 8,
      sizeBytes: 2980096,
    },
    {
      id: "simulation-summary-2",
      title: "Simulation Summary 2",
      href: "/documents/mktg2201-marketing-simulation-summary-2.pdf",
      kind: "slides",
      authorship: "mine",
      pages: 8,
      sizeBytes: 1151296,
    },
    {
      id: "simulation-summary-3",
      title: "Simulation Summary 3",
      href: "/documents/mktg2201-marketing-simulation-summary-3.pdf",
      kind: "slides",
      authorship: "mine",
      pages: 12,
      sizeBytes: 611185,
    },
    {
      id: "defense-presentation",
      title: "Marketing Strategy Defense",
      href: "/documents/mktg2201-marketing-strategy-defense-presentation.pdf",
      kind: "slides",
      authorship: "mine",
      pages: 7,
      sizeBytes: 1300795,
    },
    {
      id: "defense-script",
      title: "Marketing Strategy Defense Script",
      href: "/documents/mktg2201-marketing-strategy-defense-script.pdf",
      kind: "script",
      authorship: "mine",
      pages: 4,
      sizeBytes: 100751,
    },
  ],


  refs: { instructors: "mktg2201", team: "mktg2201" },

  headings: {
    work: {
      label: "Semester projects",
      heading: "Five assignments and a simulation",
      intro:
        "The same tools on one brand after another, from a flower retailer to a Super Bowl spot.",
    },
    team: { heading: "Simulation run with a partner." },
  },
} satisfies CourseData;
