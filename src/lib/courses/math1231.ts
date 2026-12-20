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
 * slideshow" intro is the deck's description, and the slideshow reader is a
 * full-size PDF embed. Three labels in the old Documents grid had no file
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
    "Applying derivatives, optimization, and mathematical modeling to real business decisions.",
  summary:
    "Applying derivatives, optimization, and mathematical modeling to real business decisions.",

  about: {
    heading: "Mathematics that powers business decisions.",
    paragraphs: [
      "MATH 1231 applied calculus to business and economic problems, bridging abstract mathematics with the quantitative tools used in finance, marketing, and operations. The course built a foundation in how rates of change and accumulation inform real-world decision making.",
      "Core topics included derivatives, marginal revenue, marginal cost, marginal profit, optimization, antiderivatives, definite integrals, and business/economic applications. Through applied projects, I learned to model demand, analyze revenue and cost functions, and use calculus to find optimal pricing and production strategies.",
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
    headline: "Pricing a t-shirt with calculus.",
    actionTitle: "Recommended a final selling price of $20",
    situation: [
      "Designed and evaluated a Northeastern Hockey T-shirt sales campaign using market research, demand modeling, revenue analysis, cost analysis, and calculus-based optimization.",
    ],
    role: [],
    keyNumbers: [
      { value: "50", label: "Poll participants" },
      { value: "$17.65", label: "Revenue-maximizing price", n: 50 },
      { value: "$20.39", label: "Profit-maximizing price", n: 50 },
      { value: "$20", label: "Final recommended price", n: 50 },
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
      "Using demand, revenue, cost, and profit functions derived from survey data, the profit-maximizing price was calculated at $20.39, while the revenue-maximizing price was $17.65. After balancing profitability and practical consumer pricing considerations, a final recommended selling price of $20 was selected.",
    links: [{ label: "View the presentation", deliverable: "tshirt-campaign" }],
  },

  deliverables: [
    {
      id: "tshirt-campaign",
      title: "Northeastern Hockey T-Shirt Sales Campaign",
      description:
        "Scroll through the campaign presentation, from market research and demand modeling to optimization results and the final pricing recommendation.",
      href: "/documents/math1231-tshirt-sales-campaign.pdf",
      kind: "slides",
      authorship: "mine",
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
      alt: "Front design of the Northeastern Hockey T-shirt",
      title: "Front Design",
      caption: "Minimalist Northeastern Hockey branding used for the primary retail concept.",
      orientation: "portrait",
    },
    {
      src: "/images/coursework/math1231/math1231-shirt-back.png",
      alt: "Back design of the Northeastern Hockey T-shirt",
      title: "Back Design",
      caption:
        "Heritage-inspired \u201cHome of the Huskies\u201d design created to increase perceived value and fan appeal.",
      orientation: "portrait",
    },
    {
      src: "/images/coursework/math1231/math1231-demand-curve.png",
      alt: "Profit function graph for optimal selling price",
      caption: "Profit function used to identify the optimal selling price.",
      orientation: "landscape",
    },
  ],

  embeds: [
    {
      kind: "pdf",
      deliverable: "tshirt-campaign",
      title: "Northeastern Hockey T-Shirt Sales Campaign presentation",
      size: "full",
    },
  ],

  refs: { instructors: "math1231", team: "math1231" },

  reflection: {
    heading: "What I carried forward from this course.",
    paragraphs: [],
    points: [
      {
        title: "Calculus can directly support pricing strategy",
        body: "Derivatives and optimization techniques translated abstract math into a concrete $20 price recommendation grounded in demand and cost functions.",
      },
      {
        title: "Market research improves mathematical models",
        body: "Survey data from 50 participants gave the demand model real-world validity. Without it, optimization would have been purely theoretical.",
      },
      {
        title: "Profit optimization is different from revenue optimization",
        body: "The revenue-maximizing price ($17.65) and profit-maximizing price ($20.39) diverged, reinforcing that maximizing sales volume is not the same as maximizing bottom-line returns.",
      },
    ],
  },

  headings: {
    gallery: {
      label: "Project design and analysis",
      heading: "Turning survey data into a product and a pricing recommendation.",
    },
    documents: { heading: "Course deliverables and outputs." },
  },
} satisfies CourseData;
