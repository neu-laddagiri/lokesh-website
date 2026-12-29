import type { CourseData } from "@/lib/course-schema";

/**
 * MATH 1231, moved out of src/app/coursework/math1231/page.tsx. Every sentence
 * below is the page's own; labels, link text and generic document titles
 * moved to sentence case. The deck keeps the campaign's name as its title.
 *
 * The page states its conclusion in a bullet, "Recommended a final selling
 * price of $20", so that bullet is the action title. The prices come from the
 * team's fitted model of a 50-person poll, not from sales, which is why each
 * carries n = 50 and why the result keeps the page's "derived from survey
 * data". Three prices that sit this close make a weak bar chart, so there is no
 * exhibit; the profit curve stays as the team's own image in the gallery.
 *
 * The page's six "Project Highlights" are the team's steps, not Lokesh's own
 * part, so they are not `role`. The schema has no steps list, so they sit in
 * `findings`, untitled, which the template draws as a plain list.
 *
 * The "Optimization Result" paragraph is the `result`. The "Full project
 * slideshow" intro is the deck's description. Three labels in the old Documents grid had no file
 * (Demand Analysis, Optimization Graph, Pricing Recommendation); they name
 * parts of the deck that the page covers elsewhere, so they are left out.
 *
 * The old page set no description of its own (it inherited the archive's), so
 * `metaDescription` repeats the `summary`, the text the route would fall back
 * to. It is set rather than left out because the route reads it off the union
 * of course literals, where a missing key fails `tsc`.
 *
 * The deck has 23 pages (pypdf and PyMuPDF agree), but the check script's
 * page counter reads 20 from its page tree, so `pages` is left out for now.
 */
export const math1231 = {
  slug: "math1231",
  code: "MATH 1231",
  title: "Calculus for Business and Economics",
  term: "summer-full-2025",

  metaDescription:
    "Derivatives and integrals for business problems, with a team project that puts a price on a T-shirt.",
  summary:
    "Derivatives and integrals for business problems, with a team project that puts a price on a T-shirt.",

  about: {
    heading: "Derivatives, put to work on a price",
    paragraphs: [
      "MATH 1231 ran online over the summer of 2025: rates of change, the rules for derivatives, optimization, and then integrals, with word problems about cost, revenue and profit.",
      "The semester project came in five parts. Our team of five designed a T-shirt, asked 50 people what they would pay for it, fitted a demand curve to the answers, and used derivatives to find the best price.",
    ],
  },

  skills: [
    "Business Calculus",
    "Optimization",
    "Derivative Applications",
    "Marginal Revenue",
    "Marginal Cost",
    "Profit Maximization",
    "Demand Modeling",
    "Mathematical Modeling",
    "Market Research",
  ],

  featured: {
    id: "tshirt-campaign",
    title: "Northeastern Hockey T-Shirt Sales Campaign",
    badge: "Applied project",
    headline: "Pricing a t-shirt with calculus",
    actionTitle: "Recommended a final selling price of $20",
    situation: [
      "Designed and evaluated a Northeastern Hockey T-shirt sales campaign using market research, demand modeling, revenue analysis, cost analysis, and calculus-based optimization.",
    ],
    role: [],
    keyNumbers: [
      { value: "$20", label: "final recommended price", n: 50 },
      { value: "$17.65", label: "revenue-maximizing price", n: 50 },
      { value: "$20.39", label: "profit-maximizing price", n: 50 },
      { value: "50", label: "poll participants" },
    ],
    findings: [
      { body: "Designed a hockey-themed Northeastern T-shirt product" },
      { body: "Estimated reachable target market" },
      { body: "Collected survey data from 50 participants" },
      { body: "Built demand, revenue, cost, and profit functions" },
      { body: "Found revenue-maximizing and profit-maximizing prices" },
      { body: "Recommended a final selling price of $20" },
    ],
    result:
      "From the poll, the fitted demand curve and the costs, revenue is highest at a price of $17.65 and profit at $20.39. The team recommended $20, which gives up about $7 of the projected profit.",
    links: [{ label: "View the presentation", deliverable: "tshirt-campaign" }],
  },

  deliverables: [
    {
      id: "tshirt-campaign",
      title: "Northeastern Hockey T-Shirt Sales Campaign",
      description:
        "The team’s slides: the design, the poll, the demand curve, and the price.",
      href: "/documents/math1231-tshirt-sales-campaign.pdf",
      kind: "slides",
      authorship: "mine",
      pages: 23,
      sizeBytes: 2330627,
    },
    {
      id: "syllabus",
      title: "MATH 1231 syllabus",
      href: "/documents/math1231-syllabus.pdf",
      kind: "syllabus",
      authorship: "instructor",
      pages: 4,
      sizeBytes: 235981,
    },
  ],

  gallery: [
    {
      src: "/images/coursework/math1231/math1231-shirt-front.png",
      size: [695, 919],
      alt: "Front design of the Northeastern Hockey T-shirt",
      title: "The front",
      caption: "A husky over crossed hockey sticks, small on the chest.",
      orientation: "portrait",
    },
    {
      src: "/images/coursework/math1231/math1231-shirt-back.png",
      size: [696, 922],
      alt: "Back design of the Northeastern Hockey T-shirt",
      title: "The back",
      caption:
        "“Home of the Huskies,” with the same husky, large.",
      orientation: "portrait",
    },
    {
      src: "/images/coursework/math1231/math1231-demand-curve.png",
      size: [2175, 1076],
      alt: "Profit function graph for optimal selling price",
      caption: "Profit against price. The peak is at $20.39.",
      orientation: "landscape",
    },
  ],


  refs: { instructors: "math1231", team: "math1231" },

  reflection: {
    heading: "What the prices showed",
    paragraphs: [],
    points: [
      {
        title: "Revenue peaks before profit",
        body: "Revenue is highest at $17.65 and profit at $20.39. The higher price sells fewer shirts and keeps more of each sale.",
      },
      {
        title: "A round price costs almost nothing",
        body: "At $20 the projected profit is $7,423.63, about $7 below the best price on the curve.",
      },
      {
        title: "It all rests on 50 answers",
        body: "The demand curve comes from a poll of 50 people, scaled up to the 950 buyers the team thought it could reach.",
      },
    ],
  },

  headings: {
    gallery: {
      label: "Project design and analysis",
      heading: "The shirt and its profit curve",
    },
    documents: { heading: "The slides" },
  },
} satisfies CourseData;
