import type { CourseData } from "@/lib/course-schema";

/**
 * INTB 1203, moved out of src/app/coursework/intb1203/page.tsx. Every sentence
 * below is the page's own. Edits: in house style, headings drop their closing
 * periods and document titles and labels are sentence case; and the two
 * dollar key numbers say "in the plan". The project is a seven-student plan, so its figures are
 * the plan's projections, not outcomes, and nothing here may suggest Costco
 * took part. The situation's first paragraph says it is a class assignment.
 *
 * Where the page's blocks went:
 *   - "The plan" bullets follow the assignment paragraph as `situation`
 *     paragraphs. The schema has no titled list for a featured project, and
 *     `findings` would wrongly present projections as results.
 *   - "Figures behind the analysis" is a table exhibit under that title. It
 *     restates the four figures the page prints; the column names are new.
 *   - The ethics debate is a `work` item and the section's thesis is the
 *     work heading. Its three philosopher cards are highlights that lead with
 *     the philosopher's name ("Kant: ..."): as facts, the template set each
 *     paragraph-long argument in bold across the full width.
 *
 * The final paper has 51 pages (its description says so), but the check
 * script's page counter reads 8 from this PDF's nested page tree, so `pages`
 * is left out for that file. The disputation PDF has 7 pages: a cover, the
 * "four-page team paper" the debate paragraph mentions, and works cited.
 */
export const intb1203 = {
  slug: "intb1203",
  code: "INTB 1203",
  title: "International Business and Global Social Responsibility",
  term: "fall-2026",

  metaDescription:
    "International business coursework on trade, foreign investment, culture, and ethics, featuring a seven-person plan for Costco to enter Chile and a team ethics debate.",
  summary:
    "How firms operate across borders: political economy, culture, trade, foreign direct investment, strategy, and ethics.",
  tags: [
    "Market Entry",
    "Foreign Direct Investment",
    "Cross-Cultural Business",
    "Business Ethics",
    "Global Strategy",
  ],

  about: {
    heading: "Business across borders",
    paragraphs: [
      "INTB 1203 is a four-credit course on how firms operate in more than one country. It runs on four methods: lectures, cases, debates, and group projects.",
      "The readings were Hill\u2019s Global Business Today and Sandel\u2019s Justice. I worked on a seven-person team that wrote and presented a plan for Costco to enter Chile, and on the team\u2019s ethics debate, where we argued the pro side. The course carries NUpath attributes in Ethical Reasoning and Interpreting Culture.",
    ],
  },

  topics: [
    {
      title: "Political economy",
      body: "National differences, economic development, legal systems",
    },
    { title: "Culture", body: "Communication and Hofstede's dimensions" },
    {
      title: "Ethics",
      body: "Kant, Bentham, Mill, and Rawls through Sandel's Justice, then team debates",
    },
    { title: "Trade", body: "Trade theory and government trade policy" },
    { title: "Foreign direct investment", body: "Entering foreign markets" },
    {
      title: "Strategy",
      body: "Global marketing, R&D, and the strategy of international business",
    },
    {
      title: "Leadership",
      body: "Power, influence, and change, with the film on OTPOR",
    },
    {
      title: "Market entry project",
      body: "Team paper, consultations, and a final presentation",
    },
  ],

  skills: [
    "Foreign Market Entry",
    "Foreign Direct Investment",
    "Financial Analysis",
    "Host Country Analysis",
    "Political Economy",
    "International Trade",
    "Cross-Cultural Communication",
    "Hofstede's Cultural Dimensions",
    "Ethical Reasoning",
    "Debate",
    "Strategy of International Business",
    "Team Presentation",
  ],

  featured: {
    id: "costco-chile",
    title: "A market entry plan for Costco in Chile",
    badge: "Team Foreign Market Entry Project",
    headline: "Costco into Chile",
    situation: [
      "The assignment: pick a publicly traded U.S. firm with no presence in the host country and write a plan for foreign direct investment. Our team of seven chose Costco and Chile, and wrote a paper, a 34-slide deck, and a cost model, then presented the plan to the class.",
      "A wholly owned greenfield subsidiary: one warehouse in western Greater Santiago, with a leased cross-dock on the Ruta 68 route to Valparaiso.",
      "Timeline: groundwork in 2027, build 2028 to 2029, open late 2029, evaluate 2030 to 2031, expand from 2032.",
      "Local changes: a Chilean food court, signage and labels, local payments, and solar and water plans.",
      "The early-loss reserve is measured against Costco New Zealand, which lost about NZD 34 million (about USD 20 million) before its first annual profit.",
      "Total capital at risk is less than 1% of the $15.8 billion in operating cash flow Costco generated in FY2026.",
      "Payroll of about $5.2 million per year for about 300 employees.",
    ],
    role: [
      "Interim paper: the Industry section (with a teammate) and the Ethical Dimension section.",
      "Final paper: the full Financial Analysis (with a teammate) and Figure 9.",
      "Presentation: the legal, economic, and ethical Chile slides, and two financial slides.",
      "Edited and proofread the paper and the deck.",
    ],
    keyNumbers: [
      { value: "$71-87M", label: "one-time investment in the plan" },
      {
        value: "$86-107M",
        label: "total capital at risk in the plan, with a $15-20M early-loss reserve",
      },
      { value: "34", label: "slides in the final deck" },
      { value: "7", label: "students on the team" },
    ],
    exhibits: [
      {
        id: "figures-behind-the-analysis",
        kind: "table",
        title: "Figures behind the analysis",
        alt: "Four figures behind the analysis: U.S. warehouse club and supercenter sales of $787.4B in 2025, up from $505.3B in 2015 (4.5% CAGR); Chile 31st of 182 on the 2025 Corruption Perceptions Index (score 63); Chile 41st of 177 on Yale's 2026 Environmental Performance Index (score 50.95); and a $31B Chile market size, with 20M people and 89% urban.",
        columns: ["Figure", "What it measures"],
        rows: [
          [
            "$787.4B",
            "U.S. warehouse club and supercenter sales in 2025, up from $505.3B in 2015 (4.5% CAGR)",
          ],
          ["31st of 182", "Chile on the 2025 Corruption Perceptions Index (score 63)"],
          [
            "41st of 177",
            "Chile on Yale's 2026 Environmental Performance Index (score 50.95)",
          ],
          ["$31B", "Chile market size, with 20M people and 89% urban"],
        ],
      },
    ],
  },

  work: [
    {
      id: "ethics-debate",
      kind: "assignment",
      badge: "Ethics debate",
      title: "Ethics disputation",
      description:
        "On 5 October 2026 our team argued the pro side in a class disputation, backed by a four-page team paper. A teammate and I wrote the pro section, and I presented the Mill paragraph. The paper opens by defining a poor country as a low-income economy with a GNI per capita of $1,175 or less. Of 195 countries, 25 qualify.",
      highlights: [
        "Kant: Making the poorest countries limit their growth treats their citizens as a means to an end, to fix a problem they did not mainly create.",
        "Mill: High-income countries hold 15% of the world's population and produce 34% of emissions. Low-income countries hold 9% and produce under 1%. Development first can produce more happiness.",
        "Bentham: A country without electricity, clean water, or healthcare already suffers, and an added climate charge lands on people who cannot bear it.",
      ],
      deliverables: ["ethics-disputation"],
    },
  ],

  deliverables: [
    {
      id: "final-paper",
      title: "Final paper",
      description:
        "Team I's 51-page market entry plan for Costco in Chile: host country analysis, strategy, model changes, financial analysis, and mode of entry.",
      href: "/documents/intb1203-costco-chile-final-paper.pdf",
      kind: "report",
      authorship: "mine",
      sizeBytes: 2039697,
    },
    {
      id: "presentation",
      title: "Presentation slides",
      description:
        "The 34-slide deck the team presented, from the host country analysis to the financial case and entry timing.",
      href: "/documents/intb1203-costco-chile-presentation.pdf",
      kind: "slides",
      authorship: "mine",
      pages: 34,
      sizeBytes: 22959395,
    },
    {
      id: "ethics-disputation",
      title: "Ethics disputation",
      description:
        "The team's pro-side position paper: poor nations should be exempt from sustainability initiatives.",
      href: "/documents/intb1203-ethics-disputation.pdf",
      kind: "report",
      authorship: "mine",
      pages: 7,
      sizeBytes: 139978,
    },
  ],

  refs: { instructors: "intb1203", team: "intb1203" },

  headings: {
    topics: { label: "Course topics", heading: "What the course covered" },
    work: {
      label: "Ethics debate",
      heading: "Poor nations should be exempt from sustainability initiatives",
    },
    documents: { heading: "The paper, the deck, and the debate" },
  },
} satisfies CourseData;
