import data from "@/lib/coop-data.json";
import { COOP, TIMELINE, longDate } from "@/lib/coop";
import { experience, type ExperienceEntry } from "@/lib/site-facts";
import { TIMINGS } from "@/components/coop/intro/timing";

/*
 * Every number and date "The badge" shows, read from the site's data files
 * (src/lib/coop-data.json through coop.ts, and site-facts.ts). Nothing here
 * is typed by hand: this file only picks, orders, and formats.
 *
 * Data inventory section 8 rules this chapter follows:
 * - four disjoint outcomes that sum to the total, with no conversion rates;
 * - the interview invites are their own count, never placed in an outcome tray;
 * - no company names except Verisk, and nothing about career fairs.
 */

const { search } = data;

export const TOTAL = search.coopApplications;
/** The rest of the search's ledger, as the live site counts it (coop.ts SEARCH_COUNTERS). */
export const RESUMES = search.tailoredResumes;
export const PEOPLE_MET = search.networkingContacts;
export const COMPANIES = search.companies;
export const INVITES = search.interviewInvites;
export const DAYS_TO_OFFER = search.daysFromVeriskApplicationToOffer;
/** "September 29" and its year, from the first application's ISO date. */
export const FIRST_DATE = longDate(search.firstApplication);
export const FIRST_YEAR = Number(search.firstApplication.slice(0, 4));

export type OutcomeId = "rejected" | "withdrawn" | "pending" | "yes";
export type Outcome = { id: OutcomeId; count: number; label: string };

/** Where each application stood on the day I said yes, in the order the live site lists them. */
export const OUTCOMES: readonly Outcome[] = [
  { id: "rejected", count: search.rejected, label: "rejected" },
  { id: "withdrawn", count: search.withdrawn, label: "withdrawn" },
  { id: "pending", count: search.stillPendingWhenAccepted, label: "still pending when I said yes" },
  { id: "yes", count: search.accepted, label: "yes" },
];

/** The tray the most slips go to sets the shared slip spacing, so tray fill compares honestly. */
export const MAX_OUTCOME = Math.max(...OUTCOMES.map((o) => o.count));

/** The five dated Verisk steps, with short labels for tight spots; the full label is read aloud. */
const SHORT_STEPS = ["Applied", "Video interview and Excel assessment", "Panel of eight", "Offer, same afternoon", "Accepted"];

export type Step = { iso: string; date: string; label: string; short: string; day: number };

/** Whole days since 1970 for an ISO date, so step gaps count calendar days. */
function dayNumber(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

const firstStepDay = dayNumber(TIMELINE[0].iso);

export const STEPS: readonly Step[] = TIMELINE.map((step, i) => ({
  iso: step.iso,
  date: step.date,
  label: step.label,
  short: SHORT_STEPS[i] ?? step.label,
  day: dayNumber(step.iso) - firstStepDay,
}));

/** Days from the first step (applied) to the last (accepted): the lanyard's printed span. */
export const STEP_SPAN_DAYS = STEPS[STEPS.length - 1].day;
/** "November 4": the day I said yes, the last step in the timeline. */
export const YES_DATE = longDate(TIMELINE[TIMELINE.length - 1].iso);
export const APPLIED_DATE = longDate(TIMELINE[0].iso);

export const COOP_LINE = {
  company: COOP.company,
  title: COOP.title,
  city: COOP.location.split(",")[0],
  dates: COOP.dates,
  period: COOP.period,
} as const;

/* ---------- the seven roles ---------- */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Nov 2024 to Feb 2025" starts Nov 2024; "Jan to Apr 2026" starts Jan 2026. */
function startOf(period: string) {
  const month = MONTHS.indexOf(period.slice(0, 3));
  const year = Number(period.match(/\d{4}/)?.[0] ?? 0);
  return { month, year, key: year * 12 + month, label: `${MONTHS[month] ?? ""} ${year}` };
}

/** One word the card prints in its band, taken from the role title itself. */
function bandWord(role: string) {
  const r = role.toLowerCase();
  if (r.includes("co-op")) return "CO-OP";
  if (r.includes("referee")) return "REFEREE";
  if (r.includes("coach")) return "COACH";
  if (r.includes("intern")) return "INTERN";
  if (r.includes("consultant")) return "CONSULTANT";
  if (r.includes("lead")) return "PROJECT LEAD";
  if (r.includes("webmaster")) return "WEBMASTER";
  return role.split(" ")[0].toUpperCase();
}

export type Role = ExperienceEntry & {
  id: string;
  start: string;
  band: string;
  /** The Verisk co-op is the badge itself. */
  isCoop: boolean;
};

/** All seven roles, oldest first, so they read left to right along the rule. */
export const ROLES: readonly Role[] = experience
  .map((entry) => {
    const s = startOf(entry.period);
    return {
      ...entry,
      id: `${entry.org}-${entry.role}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
      start: s.label,
      band: bandWord(entry.role),
      isCoop: entry.org === COOP.company,
      sortKey: s.key,
    };
  })
  .sort((a, b) => a.sortKey - b.sortKey)
  .map((r) => {
    const { sortKey, ...rest } = r;
    void sortKey;
    return rest;
  });

export const FIRST_ROLE_YEAR = Number(ROLES[0].start.slice(-4));

/* ---------- the "watch" button ---------- */

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
/** The intro's own running time: the desktop cut, and the shorter phone cut under 640 px. */
export const WATCH = {
  wide: clock(Math.round(TIMINGS.desktop.total)),
  narrow: clock(Math.round(TIMINGS.phone.total)),
} as const;

/** Dev-only guards, so an edit to the data cannot quietly break the trays. */
if (process.env.NODE_ENV !== "production") {
  const sum = OUTCOMES.reduce((a, o) => a + o.count, 0);
  if (sum !== TOTAL) console.warn(`[badge] outcomes sum to ${sum}, not ${TOTAL}`);
  if (ROLES.length !== experience.length) console.warn("[badge] a role went missing");
}
