import { gbst1012 } from "@/lib/courses/gbst1012";
import { courseTeams } from "@/lib/teams";

/**
 * Comparing tourism in Seoul and New York City (GBST 1012, Global Learning Experience, Spring 2026): the facts the v5
 * story is built from.
 *
 * Sources:
 * - The course file (src/lib/courses/gbst1012.ts): the code and title, the featured project's title, its question and
 *   its situation sentence (word for word), the paper (46 pages) and the presentation (17 pages) and their links, and
 *   the reflection's "Residents, businesses, policymakers, and visitors each hold legitimate but competing interests."
 *   The term's label is coursework-archive.ts's "Spring 2026".
 * - The team (src/lib/teams.ts, gbst1012): four teammates, so a team of five with Lokesh. Nothing here says who wrote
 *   which part: the course file leaves `role` empty.
 * - The research paper (/documents/GBST Tourism Group.pdf, 46 pages), as the paper cites its sources:
 *   - The 1988 Seoul Olympics: 48,000 homes demolished and 720,000 people relocated (p. 10, Park 2021).
 *   - New York began to market itself in the late 1970s, after the fiscal crisis; in 2016 visitors passed 60 million,
 *     double the 1990s (p. 13 to 14, Holley 2017).
 *   - Bedford-Stuyvesant: "a glut of homesharing listings [is] driving up prices for renters and flooding the
 *     neighborhood with visitors" (p. 12, Petro 2018).
 *   - Bukchon Hanok Village in 2023: about 6.4 million visitors, more than 1,000 times its about 6,100 residents; a
 *     27.6 percent population decline over five years; complaints to the district office up from 56 to 202 (p. 17).
 *   - A resident's street of 30 homes where only two local families remain (p. 18, KITV 2025).
 *   - The residents' protest: "The government designated our village as a Hanok Conservation Area against our will and
 *     shifted the responsibility to us" (p. 18, Korea Times 2018).
 *   - The 2024 response: a visitor curfew from 5 p.m. to 10 a.m. and color-coded management zones; residents called
 *     the measures "empty talk", citing loopholes such as exemptions for hanok hotel guests (p. 18, p. 28).
 *   - Local Law 18, enacted in September 2023: Airbnb listings in New York dropped by over 90 percent (p. 20, p. 30);
 *     homeowners, many of them Black and Latino families, had relied on short-term rental income to cover their
 *     mortgages (p. 20); vacancy at a historic low of 1.4 percent in early 2023 (p. 22, City & State New York 2025).
 *   - After the law, rents kept rising and vacancy barely changed; hotel prices rose, "suggesting that market power
 *     shifted rather than housing supply expanded" (p. 30).
 *   - The comparison: Seoul's response is behavioral regulation and spatial management, New York's market regulation
 *     and housing law; responses are reactive rather than preventive, and in neither city is the growth model
 *     reconsidered (p. 31).
 * - The presentation (/documents/Tourism Presentation.pdf, 17 slides):
 *   - Slide 2, "Seoul: a timeline of conditional hospitality": 1945 liberation, 1970s industrialization, 1988 Olympics
 *     (720K residents displaced), 1997 Hallyu, 2020s overtourism.
 *   - Slide 3, "NYC: a timeline of resentment": 1940s redlining, 1970s fiscal crisis (the city rebrands itself as a
 *     tourism product), 2001 the post-9/11 push, 2010s the Airbnb era, 2016 60M visitors (2x the 1990s figure); and
 *     the 1920s, when Chinatown was marketed as "exotic" to white tourists.
 *   - Slide 4, "Hofstede & Hall: a historical lens", in its own words: Seoul's "group harmony above individual rights"
 *     against New York's "each community defends its own turf"; in Seoul "tourists must defer to elders & locals",
 *     in New York "low hierarchy: no deference expected"; Seoul high-context ("meaning lives in relationships"), New
 *     York low-context ("meaning is explicit"). The slide also scores the Hofstede rows; the model uses only the
 *     direction the slide states in words, never a score, and no length or height stands for one.
 *   - Slides 6 to 8, "Who gets a voice in tourism decisions?": in Seoul, Bukchon became a tourist site without resident
 *     input, protests led to curfews and zoning rules, and community input is reactive, not proactive; in New York,
 *     public hearings and advocacy groups, and community pressure led to the Airbnb law (LL18).
 *   - Slides 15 and 16: what worked (less late-night disturbance; fewer Airbnb listings) and what did not (tourism
 *     volume still high; rents still rising).
 *
 * Framing: the course page states no conclusion and no role, so the story keeps to what the paper and deck say and
 * never says who wrote which part. No city logos, flags or tourism brand marks: the city names are plain type. The
 * model's street of 30 hanoks stands for the resident's street; the crowd, the guests and the brownstones are drawn to
 * show where the pressure falls, and none of their counts is a figure from the paper. The key rack's 100 tags are a
 * share (all listings before the law), and the 9 left are "over 90 percent" gone.
 */

export const SEOUL_NYC = {
  code: gbst1012.code,
  courseTitle: gbst1012.title,
  term: "Spring 2026",
  title: gbst1012.featured.title,
  question: gbst1012.featured.question,
  situation: gbst1012.featured.situation[0],
  team: (courseTeams.gbst1012?.members.length ?? 0) + 1,
  paper: { href: "/documents/GBST%20Tourism%20Group.pdf", pages: 46 },
  deck: { href: "/documents/Tourism%20Presentation.pdf", pages: 17 },

  olympics: { year: 1988, homes: 48_000, displaced: 720_000 },
  nyVisitors: { year: 2016, millions: 60, vs1990s: 2 },

  bukchon: {
    year: 2023,
    visitorsMillions: 6.4,
    residents: 6_100,
    /** "more than 1,000 times its resident population" */
    times: 1_000,
    declinePct: 27.6,
    declineYears: 5,
    complaints: [56, 202] as const,
    street: { homes: 30, families: 2 },
  },
  curfew: { year: 2024, from: "5 p.m.", to: "10 a.m.", fromHour: 17, toHour: 10 },
  localLaw18: { name: "Local Law 18", enacted: "September 2023", listingsDropPct: 90 },
  vacancy2023: 1.4,

  /**
   * Slide 4: which way each city leans on each row, in the deck's words (the main word on a tile, then a note under
   * it). Two of Hofstede's dimensions, then Hall's context. No scores.
   */
  norms: [
    { id: "collectivism", lens: "Hofstede", name: "collectivism", seoul: ["Collective", "Group harmony"], nyc: ["Individual", "Own turf"] },
    { id: "power", lens: "Hofstede", name: "power distance", seoul: ["Hierarchical", "Defer to elders"], nyc: ["Low hierarchy", "No deference"] },
    { id: "context", lens: "Hall", name: "context", seoul: ["High context", "Meaning in relationships"], nyc: ["Low context", "Meaning is explicit"] },
  ],

  /**
   * Slides 2 and 3, in order. `short` is the deck's own label on its timeline (sentence case), `what` the deck's
   * words shortened for the model's label. `year` places the event on the model's timeline; a decade starts at its
   * first year and runs ten.
   */
  timelines: {
    seoul: [
      { year: 1945, decade: false, when: "1945", short: "Liberation", what: "Liberation" },
      { year: 1970, decade: true, when: "1970s", short: "Industrialization", what: "Industrialization" },
      { year: 1988, decade: false, when: "1988", short: "Olympics", what: "Olympics, 720,000 displaced" },
      { year: 1997, decade: false, when: "1997", short: "Hallyu", what: "Hallyu, the Korean Wave" },
      { year: 2020, decade: true, when: "2020s", short: "Overtourism", what: "Overtourism" },
    ],
    nyc: [
      { year: 1920, decade: true, when: "1920s", short: "Chinatown", what: "Chinatown marketed as exotic" },
      { year: 1940, decade: true, when: "1940s", short: "Redlining", what: "Redlining" },
      { year: 1970, decade: true, when: "1970s", short: "Fiscal crisis", what: "Fiscal crisis, the city rebrands" },
      { year: 2001, decade: false, when: "2001", short: "9/11 boost", what: "Post-9/11 tourism push" },
      { year: 2010, decade: true, when: "2010s", short: "Airbnb era", what: "Airbnb era" },
      { year: 2016, decade: false, when: "2016", short: "60M visitors", what: "60 million visitors" },
    ],
  },
  reflection: "Residents, businesses, policymakers, and visitors each hold legitimate but competing interests.",
} as const;

export type TimelineEvent = (typeof SEOUL_NYC.timelines.seoul)[number] | (typeof SEOUL_NYC.timelines.nyc)[number];
