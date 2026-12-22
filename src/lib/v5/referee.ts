import { ds3000 } from "@/lib/courses/ds3000";
import { REFEREE, REFEREE_AXIS } from "@/lib/lab/findings";

/**
 * The DS 3000 referee study (Premier League Referee Study, a three-person team project): the facts its v5 model and
 * scroll story are built from. Values the site already states are read from its own data, never retyped.
 *
 * Sources:
 * - src/lib/lab/findings.ts, REFEREE: Model 1's estimate (-0.14) and 95% interval (-0.30 to +0.04), the 380 matches,
 *   the season, what the model holds constant, the method, the report. REFEREE_AXIS (-0.40 to +0.20): the honest axis
 *   every referee chart uses, so the interval is never cropped and zero sits where it falls.
 * - src/lib/courses/ds3000.ts, `featured`: the question; the raw first look (exhibit "raw-gap": away teams 2.23 and
 *   home teams 1.97 yellow cards per match); the key numbers (760 team-match rows, 1,649 card events, 24 referees,
 *   20 API requests); Model 2 (exhibit "model-2-interval" and its finding: 6.5% fewer cards, rate ratio 0.935, 95%
 *   interval 0.863 to 1.019); the result, quoted word for word.
 * - public/documents/ds3000-referee-final-report.pdf (pdftotext -layout):
 *   p.1: the 20 requests were "one for the list of matches, and 19 more for each match's team statistics and card
 *   events, 20 matches at a time".
 *   p.3: the interval is the middle 95% of 2,000 refits on the 380 matches resampled with replacement (a cluster
 *   bootstrap that keeps both rows of a match together).
 *   p.5: 93% of the bootstrap estimates are below zero; controlling for possession and the halftime score "shrinks the
 *   home gap from -0.19 (fouls only) to -0.14, so part of the away teams' extra cards comes from the situations away
 *   teams tend to be in: less of the ball and more often behind."
 *
 * Arithmetic is done here, never stored as a fact: the raw gap (2.23 - 1.97) and the counts per 100 matches.
 *
 * Framing (ds3000.ts and the report's ethics section): one season does not prove a bias, and the report draws
 * conclusions about referees only as a group, so no referee is named, shown or singled out.
 */

const featured = ds3000.featured;

function barValue(exhibitId: string, label: string) {
  const ex = featured.exhibits.find((e) => e.id === exhibitId);
  if (!ex || ex.kind !== "bar") throw new Error(`DS 3000 bar exhibit "${exhibitId}" is missing`);
  const row = ex.series.find((s) => s.label === label);
  if (!row) throw new Error(`DS 3000 exhibit "${exhibitId}" has no "${label}"`);
  return row.value;
}

function intervalRow(exhibitId: string) {
  const ex = featured.exhibits.find((e) => e.id === exhibitId);
  if (!ex || ex.kind !== "interval") throw new Error(`DS 3000 interval exhibit "${exhibitId}" is missing`);
  return ex.rows[0];
}

function keyNumber(label: string) {
  const k = featured.keyNumbers.find((n) => n.label === label);
  if (!k) throw new Error(`DS 3000 key number "${label}" is missing`);
  return k.value;
}

const away = barValue("raw-gap", "Away teams");
const home = barValue("raw-gap", "Home teams");
const poisson = intervalRow("model-2-interval");

export const REFEREE_STUDY = {
  /** "Do Premier League referees favor the home team?" */
  headline: featured.headline,
  /** "At equal fouls, possession, and halftime score, do away teams get more yellow cards?" */
  question: featured.question,
  season: REFEREE.season,
  matches: REFEREE.n,
  /** "760", "1,649", "24", "20" as the page prints them. */
  teamRows: keyNumber("team-match rows"),
  cardEvents: keyNumber("card events"),
  referees: keyNumber("referees"),
  requests: Number(keyNumber("API requests")),
  /** Report p.1: one request for the list of matches, then 19 of 20 matches each. */
  perRequest: 20,
  /** Yellow cards per match, before anything is held equal. */
  away,
  home,
  heldConstant: REFEREE.heldConstant,
  /** Report p.5: the home gap with only fouls held equal (home minus away, cards per match). */
  foulsOnly: -0.19,
  /** Model 1, home minus away, yellow cards per match, and its 95% interval. */
  estimate: REFEREE.estimate,
  lo: REFEREE.lo,
  hi: REFEREE.hi,
  level: REFEREE.level,
  method: REFEREE.method,
  /** Report p.3 and p.5. */
  resamples: 2000,
  belowZeroPct: 93,
  /** Model 2 (ds3000.ts). */
  poissonFewerPct: 6.5,
  rateRatio: poisson.estimate,
  rateLo: poisson.low,
  rateHi: poisson.high,
  /** The page's own words for the conclusion (ds3000.ts `result`). */
  result: featured.result,
  report: REFEREE.report,
} as const;

export const REFEREE_AXIS_RANGE = REFEREE_AXIS;

/** The raw gap, away minus home, cards per match (arithmetic on the two averages). */
export const RAW_GAP = Math.round((away - home) * 100) / 100;

/** Cards per 100 matches: one card in the model is one yellow card per 100 matches. */
export const per100 = (perMatch: number) => Math.round(Math.abs(perMatch) * 100);

/** "−0.30", "+0.04", "0" with a true minus sign. */
export { signed } from "@/lib/lab/findings";
