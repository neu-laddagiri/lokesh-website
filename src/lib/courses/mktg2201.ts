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
  school: "D'Amore-McKim School of Business",
  credits: 4,

  metaDescription:
    "Marketing coursework covering strategy, consumer behavior, branding, digital marketing, the Spotify Match innovation project, and a semester-long competitive marketing simulation.",
  summary:
    "This course explored marketing strategy, consumer behavior, branding, positioning, pricing, promotion, digital marketing, product strategy, and marketing simulations through presentations, case studies, and applied projects.",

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
    { value: "11", label: "Course Deliverables", derive: "ownDeliverables" },
    { value: "5", label: "Presentation Projects" },
    { value: "1", label: "Semester Simulation" },
    { value: "30+", label: "Marketing Concepts" },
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
        "Developed a strategic recommendation for Calyx Flowers using segmentation, targeting, positioning, competitive analysis, value proposition development, and growth strategy frameworks.",
      deliverables: ["calyx-case-study", "calyx-case"],
    },
    {
      id: "market-research-proposal",
      kind: "assignment",
      title: "Market Research Proposal",
      badge: "Research",
      description:
        "Designed a complete market research proposal including research design, sampling strategy, data collection methods, and managerial recommendations.",
      deliverables: ["dunkin-vs-starbucks"],
    },
    {
      id: "super-bowl-ad",
      kind: "assignment",
      title: "Super Bowl Advertising Analysis",
      badge: "Advertising",
      description:
        "Analyzed a Super Bowl advertising campaign through segmentation, positioning, branding, promotion mix, and value proposition.",
      deliverables: ["super-bowl-ad"],
    },
    {
      id: "digital-marketing-audit",
      kind: "assignment",
      title: "Digital Marketing Audit",
      badge: "Digital Marketing",
      description:
        "Performed a digital marketing audit by evaluating online advertising, targeting, personalization, customer profiling, and platform strategies.",
      deliverables: ["digital-marketing-audit"],
    },
    {
      id: "apple-promotion-place",
      kind: "assignment",
      title: "Apple Promotion & Place Strategy",
      badge: "Branding",
      tag: "Featured Assignment",
      description:
        "Presented an analysis of Apple's value proposition, promotion strategy, retail stores, omnichannel distribution, and global competition.",
      highlights: [
        "Quiz 2 presentation",
        "Promotion strategy",
        "Distribution strategy",
        "Consumer targeting",
        "Value proposition",
      ],
      deliverables: ["apple-promotion-place"],
    },
    {
      id: "marketing-simulation",
      kind: "simulation",
      title: "Marketing Strategy Simulation",
      headline: "Semester-Long Competitive Business Simulation",
      description:
        "Participated in a semester-long competitive marketing simulation where our two-person team managed a bicycle company by making strategic decisions involving pricing, segmentation, product development, advertising, budgeting, distribution, expansion, and competitive positioning while responding to evolving market conditions.",
      facts: [
        { label: "Duration", value: "Entire Semester" },
        { label: "Team", value: "Two people: Lokesh and Chirag Daas" },
        { label: "Focus", value: "Strategic Decision Making" },
        {
          label: "Topics",
          value: [
            "Segmentation",
            "Pricing",
            "Promotion",
            "Product Strategy",
            "Competitive Analysis",
          ],
        },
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
        "Initial market positioning, customer segmentation, and early strategic decisions.",
      deliverables: ["simulation-summary-1"],
    },
    {
      id: "simulation-summary-2",
      kind: "milestone",
      parent: "marketing-simulation",
      phase: "Expansion",
      title: "Simulation Summary 2",
      description:
        "Pricing refinement, competitive adjustments, advertising strategy, and expansion.",
      deliverables: ["simulation-summary-2"],
    },
    {
      id: "simulation-summary-3",
      kind: "milestone",
      parent: "marketing-simulation",
      phase: "Optimization",
      title: "Simulation Summary 3",
      description: "Final strategic performance review and business outcomes.",
      deliverables: ["simulation-summary-3"],
    },
    {
      id: "marketing-strategy-defense",
      kind: "milestone",
      parent: "marketing-simulation",
      phase: "Final Defense",
      title: "Marketing Strategy Defense",
      badge: "Final Defense",
      tag: "Simulation Final",
      description:
        "Closed the simulation by defending the team's decisions in a courtroom-style mock trial titled \u201cThe People v. Scuderia AddaDaas,\u201d using marketing theory, pricing strategy, segmentation, positioning, and simulation performance data.",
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
      description: "Supporting case document used for strategic analysis.",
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

  embeds: [
    { kind: "pdf", deliverable: "calyx-case-study", size: "thumbnail" },
    { kind: "pdf", deliverable: "dunkin-vs-starbucks", size: "thumbnail" },
    { kind: "pdf", deliverable: "super-bowl-ad", size: "thumbnail" },
    { kind: "pdf", deliverable: "digital-marketing-audit", size: "thumbnail" },
    { kind: "pdf", deliverable: "apple-promotion-place", size: "thumbnail" },
    {
      kind: "pdf",
      deliverable: "spotify-match",
      title: "Spotify Match marketing strategy presentation preview",
      size: "thumbnail",
    },
    { kind: "pdf", deliverable: "simulation-summary-1", size: "thumbnail" },
    { kind: "pdf", deliverable: "simulation-summary-2", size: "thumbnail" },
    { kind: "pdf", deliverable: "simulation-summary-3", size: "thumbnail" },
    {
      kind: "pdf",
      deliverable: "defense-presentation",
      title: "Marketing Strategy Defense presentation preview",
      size: "thumbnail",
    },
  ],

  refs: { instructors: "mktg2201", team: "mktg2201" },

  headings: {
    work: {
      label: "Semester Projects",
      heading: "Strategy, research, and real-world marketing analysis.",
      intro:
        "Each project put the same frameworks against a different brand, from a flower retailer to a Super Bowl spot.",
    },
    team: { heading: "Simulation run with a partner." },
  },
} satisfies CourseData;
