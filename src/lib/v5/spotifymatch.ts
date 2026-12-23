import { mktg2201 } from "@/lib/courses/mktg2201";

/**
 * MKTG 2201's class project, Spotify Match: the facts its v5 model and scroll story are built from. Values the site
 * already states are read from its own data, never retyped.
 *
 * Sources:
 * - src/lib/courses/mktg2201.ts: the code and title; the term (spring-2026, "Spring 2026" in coursework-archive.ts);
 *   `featured`: the title "Spotify Match", the badge "Final Exam Presentation", the situation ("My final exam
 *   presentation: a new service idea for Spotify, a music-based dating feature built into Premium", and the talk's
 *   topics), the role, and the six facets (product idea, target market, value proposition, revenue model, marketing
 *   strategy, innovation). Its header: the page words no conclusion and no result for Spotify Match, since it is a
 *   final exam presentation and not a study; nothing here does either.
 * - src/lib/course-projects.ts: the project id spotify-match and its page title, "Spotify Match: a music-based dating
 *   feature, pitched in class".
 * - src/lib/teams.ts: mktg2201's team is the marketing simulation's (Chirag Daas). Spotify Match is "My final exam
 *   presentation" in the course file, so the story says "I" and names no one else.
 * - public/documents/mktg2201-spotify-match-marketing-strategy.pdf, his deck (21 pages; 12 slides and 9 exhibits).
 *   Text layer (pdftotext -layout) unless marked "image", which means read off the rendered page:
 *   p1 (image): the title slide, "Spotify Match", by Lokesh A.
 *   p2-p12, the left rail: the talk's ten sections, in order (SECTIONS below).
 *   p3, "The Insight": "Tinder paying users dropped from 10.8M to 9.8M. Bumble down 16% YoY"; "years of unfiltered
 *   listening data on 751M people".
 *   p4, "Introducing Spotify Match": "A dating feature built into Spotify Premium. No swiping. No bios. Your listening
 *   history IS your profile."; "The only dating feature where your taste speaks before you do."; Music Match Score
 *   ("Algorithm compares listening history, top genres, playlists, and Wrapped data to generate a % compatibility
 *   score with nearby users"), Song-First Chat ("Instead of an opening line, you send a song"), Blend Dates ("Matched
 *   users get a shared 'Blend' playlist (this feature already exists on Spotify!) that evolves as both keep
 *   listening").
 *   p6, "Positioning": the statement's target, "single Gen Z and Millennial music lovers"; "'More for the same':
 *   Spotify Match adds a dating feature at no extra cost to Premium subscribers"; (image) the grid's cell "SPOTIFY
 *   MATCH ($0 add-on to Premium $11.99)".
 *   p8, "Pricing Strategy": captive-product pricing, "Match is 'free' but requires Spotify Premium ($11.99/mo)", the
 *   printer-and-ink comparison, "converting Spotify's 461M free users to Premium"; optional-product pricing: Super
 *   Match boost $2.99/mo (5 highlighted profiles/day), See Who Liked You $4.99/mo, Profile Boost $1.99 each;
 *   (image) product line pricing: Spotify Free "$0/mo, No access to Match", Spotify Premium "$11.99/mo, Match
 *   included (5 matches/day)", Match Power-Ups "$2.99-$4.99/mo, Unlimited matches + extras".
 *   p9, "Promotion & Distribution": "Zero-level channel: direct-to-consumer through Spotify's existing app across 180+
 *   markets. No separate download, no new profile creation. You just opt in."; "Match requires one toggle."
 *   p10 (image), "Market Sizing & Launch Plan", the bottom-up sizing: "# of buyers: 290M Premium subscribers"; "Single
 *   & 18-34: ~40% = 116M eligible users"; "Opt-in rate: Target 5% = 5.8M Match users"; "Direct rev (10% buy
 *   power-ups): ~$21M/yr"; "Real value: Premium conversion lift from free users. If Match converts just 1% of 461M
 *   free users -> 4.6M new Premium subs = ~$660M/yr in new subscription revenue." The launch plan's first step,
 *   "Beta in 3 college markets"; text layer: "beta testing before full investment, with a built-in pivot to 'Spotify
 *   Friends' (social matching without dating) if the dating angle declines."
 *   p11 (image), "Risks, Ethics & Safety": five risks, each with its answer (RISKS below).
 *
 * Framing (absolute): a class proposal. Nothing may suggest Spotify took part in, endorsed or saw it: no logo, no
 * icon, no green, no rebuilt app screens; the name in plain type only. The sizing is the deck's own estimate, built
 * on its stated assumptions (about 40%, a 5% target, 1%, 10%); the story says so wherever it uses it. The launch
 * plan's quarters are left out, so nothing reads as a launch that happened.
 */

const featured = mktg2201.featured;

export const MATCH = {
  code: mktg2201.code,
  /** The term's label in coursework-archive.ts. */
  term: "Spring 2026",
  title: featured.title,
  badge: featured.badge,
  situation: featured.situation[0],
  role: featured.role[0],
  deck: "/documents/mktg2201-spotify-match-marketing-strategy.pdf",
  author: "Lokesh Addagiri",
  /** p4, word for word. */
  tagline: "The only dating feature where your taste speaks before you do.",
  /** p6's target, word for word. */
  target: "single Gen Z and Millennial music lovers",
} as const;

/** The talk's ten sections, in order (the deck's left rail), in sentence case. The record on the platter has a track for each. */
export const SECTIONS = [
  "Spotify today",
  "The insight",
  "Introducing Spotify Match",
  "SWOT analysis",
  "Positioning",
  "The product",
  "Pricing strategy",
  "Promotion and distribution",
  "Market sizing and launch plan",
  "Risks, ethics and safety",
] as const;

/** p3: why now. */
export const INSIGHT = { tinderPayingFrom: 10.8, tinderPayingTo: 9.8, bumbleDownPct: 16, listeners: 751 } as const;

/** p6, p8: the prices, dollars a month unless marked. */
export const PRICES = {
  free: 0,
  premium: 11.99,
  matchesPerDay: 5,
  powerUps: [2.99, 4.99],
  superMatch: 2.99,
  seeWhoLikedYou: 4.99,
  /** One-time, each. */
  profileBoost: 1.99,
} as const;

/** p10's bottom-up sizing, in millions of people and millions of dollars a year: the deck's estimate. */
export const SIZING = {
  premium: 290,
  eligibleShare: 0.4,
  eligible: 116,
  optInShare: 0.05,
  matchUsers: 5.8,
  powerUpShare: 0.1,
  directRevenue: 21,
  free: 461,
  upgradeShare: 0.01,
  upgrades: 4.6,
  upgradeRevenue: 660,
} as const;

/** p9 and p10: how it reaches people. */
export const LAUNCH = { markets: "180+", betaMarkets: 3, pivot: "Spotify Friends" } as const;

/** p11: the five risks and the deck's answer to each, shortened to their first measure. */
export const RISKS = [
  { risk: "User safety", answer: "mandatory opt-in, photo verification, block and report tools, city-level proximity only" },
  { risk: "Brand dilution", answer: "a feature inside Spotify, not a rebrand" },
  { risk: "Privacy", answer: "granular opt-in controls, anonymized matching until mutual consent" },
  { risk: "Regulation as a dating service", answer: "proactive compliance, age verification" },
  { risk: "Algorithmic fairness", answer: "no discrimination by protected characteristics, regular audits" },
] as const;

/** "$11.99", "$0". */
export const usd = (v: number) => (Number.isInteger(v) ? `$${v}` : `$${v.toFixed(2)}`);
/** 290 to "290M", 5.8 to "5.8M". */
export const millions = (v: number) => `${v.toLocaleString("en-US")}M`;
