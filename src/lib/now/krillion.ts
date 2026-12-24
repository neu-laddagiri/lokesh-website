/**
 * Krillion (krillion.io), the daily trivia dive: its calendar, its scoring,
 * and the parser behind /log and POST /api/krillion. Pure code with no server
 * imports, so the log page previews exactly what the API will save.
 *
 * Seven prompts a day, each scored by how rare the answer is (a tier, or a
 * miss for 0), for up to 700 points. Depth is points x 10 metres. Krillion
 * numbers its daily dives from 2026-07-16 (Dive #1) on the New York calendar
 * and opens a new one at midnight there, so a dive number gives its date
 * exactly (Dive #160 is 2026-12-22). Its Share button copies:
 *
 *   Krillion #160 🦐
 *   435
 *
 *   🫧🐟🦑🏮🌟🤡⬛
 *
 *   https://krillion.io
 *
 * Archive replays ("Krillion ⟲ #158"), Shuffle and Unlimited rounds share in
 * the same shape. They aren't the day's dive, so the parser turns them away.
 *
 * An iPhone's Action Button can send the results screen itself: a Shortcut takes
 * a screenshot and sends the text on it (readScreen).
 */

export const KRILLION_TIME_ZONE = "America/New_York";
/** The day of Dive #1. */
export const KRILLION_FIRST_DIVE = "2026-07-16";
export const KRILLION_ROUNDS = 7;
export const KRILLION_MAX_POINTS = 700;
export const KRILLION_METRES_PER_POINT = 10;
/** The site keeps this many days of dives: today and the 59 before it. */
export const KRILLION_KEEP_DAYS = 60;

export type KrillionTierId = "plankton" | "tooclever" | "schooler" | "rare" | "deepcut" | "krillion";
/** One prompt's result: the tier his answer landed in, or a miss (0 points). */
export type KrillionRound = KrillionTierId | "miss";

export type KrillionTier = {
  id: KrillionTierId;
  name: string;
  points: number;
  /** The emoji Krillion's share text uses for the tier. */
  emoji: string;
};

/** Krillion's tiers, as its own code defines them. */
export const KRILLION_TIERS: readonly KrillionTier[] = [
  { id: "plankton", name: "Plankton", points: 10, emoji: "\u{1FAE7}" }, // bubbles
  { id: "tooclever", name: "Too Clever", points: 15, emoji: "\u{1F921}" }, // clown face
  { id: "schooler", name: "Schooler", points: 30, emoji: "\u{1F41F}" }, // fish
  { id: "rare", name: "Rare", points: 60, emoji: "\u{1F991}" }, // squid
  { id: "deepcut", name: "Deep Cut", points: 85, emoji: "\u{1F3EE}" }, // red paper lantern
  { id: "krillion", name: "One in a Krillion", points: 100, emoji: "\u{1F31F}" }, // glowing star
];

/** A missed prompt, worth 0: a black square. */
export const KRILLION_MISS_EMOJI = "\u2B1B";

const TIER_BY_EMOJI = new Map(KRILLION_TIERS.map((tier) => [tier.emoji, tier]));
const TIER_BY_ID = new Map(KRILLION_TIERS.map((tier) => [tier.id, tier]));

export function roundPoints(round: KrillionRound): number {
  return round === "miss" ? 0 : (TIER_BY_ID.get(round)?.points ?? 0);
}

export function roundEmoji(round: KrillionRound): string {
  return round === "miss" ? KRILLION_MISS_EMOJI : (TIER_BY_ID.get(round)?.emoji ?? KRILLION_MISS_EMOJI);
}

export function isKrillionRound(value: unknown): value is KrillionRound {
  return value === "miss" || (typeof value === "string" && TIER_BY_ID.has(value as KrillionTierId));
}

/** Every day total that seven rounds can add up to, for catching typos. */
const REACHABLE_POINTS: ReadonlySet<number> = (() => {
  const values = [0, ...KRILLION_TIERS.map((tier) => tier.points)];
  let sums = new Set([0]);
  for (let round = 0; round < KRILLION_ROUNDS; round++) {
    const next = new Set<number>();
    for (const sum of sums) for (const value of values) next.add(sum + value);
    sums = next;
  }
  return sums;
})();

// ---------- The New York calendar ----------

const DAY_MS = 86_400_000;

const NEW_YORK_DATE = new Intl.DateTimeFormat("en-US", {
  timeZone: KRILLION_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's date (YYYY-MM-DD) in New York, where Krillion's day turns over. */
export function krillionToday(now: Date = new Date()): string {
  let year = "";
  let month = "";
  let day = "";
  for (const part of NEW_YORK_DATE.formatToParts(now)) {
    if (part.type === "year") year = part.value;
    else if (part.type === "month") month = part.value;
    else if (part.type === "day") day = part.value;
  }
  return `${year}-${month}-${day}`;
}

function utcDay(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

/** A real calendar date written YYYY-MM-DD. */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = utcDay(value);
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(value);
}

export function addDays(date: string, days: number): string {
  return new Date(utcDay(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (negative when `to` comes first). */
export function daysBetween(from: string, to: string): number {
  return Math.round((utcDay(to) - utcDay(from)) / DAY_MS);
}

export function diveForDate(date: string): number {
  return daysBetween(KRILLION_FIRST_DIVE, date) + 1;
}

export function dateForDive(dive: number): string {
  return addDays(KRILLION_FIRST_DIVE, dive - 1);
}

/** Midnight UTC at the start of `date`, in epoch milliseconds. */
export function dateStartUtc(date: string): number {
  return utcDay(date);
}

const LONG_DATE = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
});

/** "Tue, Dec 22, 2026". */
export function formatDiveDate(date: string): string {
  return LONG_DATE.format(new Date(utcDay(date)));
}

/** "4,350 m". */
export function formatDepth(metres: number): string {
  return `${metres.toLocaleString("en-US")} m`;
}

/** "Dive #160: 435 points (4,350 m), Tue, Dec 22, 2026". */
export function describeDive(entry: { dive: number; points: number; depth: number; date: string }): string {
  const unit = entry.points === 1 ? "point" : "points";
  return `Dive #${entry.dive}: ${entry.points} ${unit} (${formatDepth(entry.depth)}), ${formatDiveDate(entry.date)}`;
}

// ---------- The parser ----------

export type KrillionParsed = {
  dive: number;
  points: number;
  depth: number;
  /** The dive's day, YYYY-MM-DD in New York. */
  date: string;
  /** The seven rounds from the emoji row, when it was pasted and agrees with the points. */
  rounds: KrillionRound[] | null;
  /** The share of the day's players it beat (0 to 100), which only the results screen says. */
  betterThan: number | null;
  /** Things worth a second look that don't block saving. */
  warnings: string[];
};

export type KrillionParse = ({ ok: true } & KrillionParsed) | { ok: false; error: string };

export type KrillionParseOptions = {
  /** Today's date in New York: krillionToday(). */
  today: string;
  /** A dive number given apart from the text (the API's `dive` field). */
  dive?: number | null;
};

// A number written plainly or with thousands commas: "435", "4,350".
const NUMBER = String.raw`(\d{1,3}(?:,\d{3})+|\d+)`;
// The character before a number: the start, or anything that isn't part of a word, a decimal or a list.
const BEFORE = String.raw`(^|[^\p{L}\p{N}_.,])`;

const LINK_PATTERN = /(?:https?:\/\/|www\.)\S+|\bkrillion\.io\S*/giu;
/** "#160", "Dive 160", "Dive #160". */
const DIVE_PATTERN = /(?:#|\bdive\s*#?)\s*(\d{1,5})(?!\d)/giu;
/** "4,350 m", "-4,350m" (the results screen), "4350 metres". */
const DEPTH_PATTERN = new RegExp(String.raw`${BEFORE}[-\u2212]?\s*${NUMBER}\s*(?:m|meters?|metres?)(?![\p{L}\p{N}_])`, "giu");
/** "435 points", "435 pts". */
const POINTS_PATTERN = new RegExp(String.raw`${BEFORE}${NUMBER}\s*(?:points?|pts?)(?![\p{L}\p{N}_])`, "giu");
/** "435/700". */
const OUT_OF_PATTERN = new RegExp(String.raw`${BEFORE}(\d{1,3})\s*\/\s*${KRILLION_MAX_POINTS}(?!\d)`, "gu");
/** "Score: 435". */
const SCORE_PATTERN = /\bscore\s*[:=]?\s*(\d{1,3})(?![\d,])/giu;
/** Any other number standing on its own, like the score line of the share text. */
const BARE_PATTERN = new RegExp(String.raw`(^|[^\p{L}\p{N}_.,:/#])${NUMBER}(?![\p{L}\p{N}_%]|[.,:/]\d)`, "gu");

// ---------- The results screen ----------

const DASH = String.raw`[-\u2010-\u2015\u2212]`;
/** "Dive #161 complete", with the "#" read as whatever it was taken for: "0161", "H161", "# 161". */
const SCREEN_HEADING = /\bdive\s*([#\p{L}\p{N}]{0,2}\s?\d{1,6})\s*complete\b/iu;
/** The same for an Unlimited run: "\u221E Dive #12 complete". */
const SCREEN_UNLIMITED = /\u221E\s*dive\b/iu;
/** The depth beside the points: "-4,350m", also "-4, 350m" and "-4.350 m". */
const SCREEN_DEEP = new RegExp(String.raw`(?<![\p{L}\p{N}.,])(\d)\s?[,.]\s?(\d{3})\s?m(?![\p{L}\p{N}])`, "giu");
/** A depth under 1,000 m: "-850m". The minus tells it from other lengths. */
const SCREEN_SHALLOW = new RegExp(String.raw`${DASH}\s?(\d{1,3})\s?m(?![\p{L}\p{N}])`, "giu");
/** "Better than 86% of today's players", to two decimals near the top. */
const SCREEN_BETTER = /\bbetter\s*than\s*(\d{1,3}(?:[.,]\d{1,2})?)\s?%/iu;
/** Numbers standing on their own: the points, among the chart's axis and the phone's clock. */
const SCREEN_NUMBER = /(?<![\p{L}\p{N}.,:#/-])\d{1,3}(?![\p{L}\p{N}%]|[.,:/]\d)/gu;

/**
 * The result on a screenshot of Krillion's results screen; null when the text isn't from one. The screen says
 * "DIVE #161 COMPLETE", the points in large type and the depth beside them ("-4,350m"), between a chart's axis, an ad
 * and the phone's clock, and how many of the day's players that beats. Text read off a picture is loose, so the points
 * and the depth have to agree, or the depth has to be the only one there, and the dive has to be today's or
 * yesterday's (an Unlimited run or a replay has another number).
 */
function readScreen(text: string, today: string): { dive: number; points: number; betterThan: number | null } | { error: string } | null {
  const heading = text.match(SCREEN_HEADING);
  if (!heading) return null;
  if (SCREEN_UNLIMITED.test(text)) return { error: "That's an Unlimited round. Only the daily dive is logged here." };
  const digits = heading[1].replace(/\D/g, "");
  const newest = diveForDate(today);
  const dive = [newest, newest - 1].find((n) => digits.endsWith(String(n)));
  if (dive === undefined) {
    return { error: `That screen shows Dive #${Number(digits)}. Only today's dive (#${newest}) or yesterday's can be logged from the screen.` };
  }

  const fits = (depth: number) => depth % KRILLION_METRES_PER_POINT === 0 && REACHABLE_POINTS.has(depth / KRILLION_METRES_PER_POINT);
  const deep = [...new Set([...text.matchAll(SCREEN_DEEP)].map((m) => Number(m[1] + m[2])))].filter(fits);
  const shallow = [...new Set([...text.matchAll(SCREEN_SHALLOW)].map((m) => Number(m[1])))].filter(fits);
  const numbers = new Set([...text.matchAll(SCREEN_NUMBER)].map((m) => Number(m[0])));
  const agreed = [...deep, ...shallow].filter((depth) => numbers.has(depth / KRILLION_METRES_PER_POINT));
  const depth = agreed.length === 1 ? agreed[0] : agreed.length === 0 && deep.length === 1 ? deep[0] : null;
  if (depth === null) {
    return { error: "Couldn't read your points off the screen. Scroll to the top of your results and try again, or tap Copy result first." };
  }
  const better = text.match(SCREEN_BETTER);
  const share = better ? Number(better[1].replace(",", ".")) : NaN;
  return { dive, points: depth / KRILLION_METRES_PER_POINT, betterThan: share <= 100 ? share : null };
}

function toNumber(digits: string): number {
  return Number(digits.replace(/,/g, ""));
}

function only<T>(values: Set<T>): T {
  return values.values().next().value as T;
}

function listOf(values: Iterable<number>, prefix = ""): string {
  return [...values].map((value) => `${prefix}${value}`).join(", ");
}

/**
 * Reads a pasted Krillion result, or a number typed by hand, into the entry
 * the site saves. Points come from "435 pts", "435/700", a depth like
 * "4,350 m" (points = depth / 10), or a bare number from 0 to 700. The dive
 * comes from "#160" when it's there, and from today's date when it isn't.
 */
export function parseKrillion(input: string, options: KrillionParseOptions): KrillionParse {
  const fail = (error: string): KrillionParse => ({ ok: false, error });
  const text = input ?? "";
  const warnings: string[] = [];

  if (!isIsoDate(options.today)) return fail("Today's date is missing.");
  if (!text.trim()) return fail("Paste Krillion's share text, or type your points.");

  const screen = readScreen(text, options.today);
  if (screen) {
    if ("error" in screen) return fail(screen.error);
    return {
      ok: true,
      ...screen,
      depth: screen.points * KRILLION_METRES_PER_POINT,
      date: dateForDive(screen.dive),
      rounds: null,
      warnings: [],
    };
  }

  if (/\u27F2/u.test(text)) return fail("That's an archive replay. Only the day's own dive is logged here.");
  if (/\u221E/u.test(text) || /\bshuffle\b/iu.test(text)) {
    return fail("That's a Shuffle or Unlimited round. Only the daily dive is logged here.");
  }

  // The emoji row: one emoji per prompt.
  const rounds: KrillionRound[] = [];
  for (const char of text) {
    if (char === KRILLION_MISS_EMOJI) rounds.push("miss");
    else {
      const tier = TIER_BY_EMOJI.get(char);
      if (tier) rounds.push(tier.id);
    }
  }

  let rest = text.replace(LINK_PATTERN, " ");

  const dives = new Set<number>();
  rest = rest.replace(DIVE_PATTERN, (_match, digits: string) => {
    dives.add(Number(digits));
    return " ";
  });
  if (dives.size > 1) return fail(`Found more than one dive number (${listOf(dives, "#")}).`);

  const depths = new Set<number>();
  rest = rest.replace(DEPTH_PATTERN, (_match, before: string, digits: string) => {
    depths.add(toNumber(digits));
    return `${before} `;
  });
  if (depths.size > 1) return fail(`Found more than one depth (${[...depths].map(formatDepth).join(", ")}).`);

  const stated = new Set<number>();
  const takeStated = (_match: string, before: string, digits: string) => {
    stated.add(toNumber(digits));
    return `${before} `;
  };
  rest = rest.replace(POINTS_PATTERN, takeStated);
  rest = rest.replace(OUT_OF_PATTERN, takeStated);
  rest = rest.replace(SCORE_PATTERN, (_match, digits: string) => {
    stated.add(toNumber(digits));
    return " ";
  });
  if (stated.size > 1) return fail(`Found more than one score (${listOf(stated)}).`);

  const bare = new Set<number>();
  const tooBig = new Set<number>();
  for (const match of rest.matchAll(BARE_PATTERN)) {
    const value = toNumber(match[2]);
    if (value <= KRILLION_MAX_POINTS) bare.add(value);
    else tooBig.add(value);
  }

  // Whatever was copied last, with a number in it somewhere ("Room 214"), is not a score.
  if (!stated.size && !depths.size && !rounds.length && !/krillion/iu.test(text) && /\p{L}{2}/u.test(rest)) {
    return fail("That isn't a Krillion result. On your results, tap Copy result, then try again.");
  }

  // Points: a stated score first, then a lone number, then the depth, then the emoji row.
  let points: number | null = stated.size === 1 ? only(stated) : null;
  if (points === null && bare.size > 1) {
    return fail(`Found more than one number (${listOf(bare)}). Put # before the dive number, or "pts" after your points.`);
  }
  if (points === null && bare.size === 1) points = only(bare);

  if (depths.size === 1) {
    const depth = only(depths);
    if (depth % KRILLION_METRES_PER_POINT !== 0) {
      return fail(`Depth goes in steps of ${KRILLION_METRES_PER_POINT} m, so ${formatDepth(depth)} can't be right.`);
    }
    const fromDepth = depth / KRILLION_METRES_PER_POINT;
    if (points === null) points = fromDepth;
    else if (points !== fromDepth) {
      return fail(`${points} points is ${formatDepth(points * KRILLION_METRES_PER_POINT)}, but the text says ${formatDepth(depth)}.`);
    }
  }

  let savedRounds: KrillionRound[] | null = null;
  if (rounds.length === KRILLION_ROUNDS) {
    const fromRounds = rounds.reduce((sum, round) => sum + roundPoints(round), 0);
    if (points === null) points = fromRounds;
    if (points === fromRounds) savedRounds = rounds;
    else warnings.push(`The round emojis add up to ${fromRounds}, not ${points}, so they won't be saved.`);
  } else if (rounds.length > 0) {
    warnings.push(`Found ${rounds.length} round emojis instead of ${KRILLION_ROUNDS}, so they won't be saved.`);
  }

  if (points === null) {
    if (tooBig.size === 1 && bare.size === 0) {
      return fail(`Points go from 0 to ${KRILLION_MAX_POINTS}, so ${only(tooBig)} is too many.`);
    }
    return fail(`Couldn't find your points. Paste Krillion's share text, or type a number from 0 to ${KRILLION_MAX_POINTS}.`);
  }
  if (!Number.isSafeInteger(points) || points < 0 || points > KRILLION_MAX_POINTS) {
    return fail(`Points go from 0 to ${KRILLION_MAX_POINTS}.`);
  }
  if (!REACHABLE_POINTS.has(points)) {
    warnings.push(`No mix of ${KRILLION_ROUNDS} rounds adds up to ${points}. Check for a typo.`);
  }

  // The dive: from the text or the `dive` option, else today's.
  const fromText = dives.size === 1 ? only(dives) : null;
  const given = options.dive ?? null;
  if (given !== null && (!Number.isSafeInteger(given) || given < 1)) {
    return fail("The dive number should be a whole number from 1 up.");
  }
  if (given !== null && fromText !== null && given !== fromText) {
    return fail(`The text says Dive #${fromText}, but the dive was set to #${given}.`);
  }
  let dive = given ?? fromText;
  let date: string;
  if (dive === null) {
    date = options.today;
    dive = diveForDate(date);
  } else {
    if (dive < 1) return fail("Dive numbers start at #1.");
    date = dateForDive(dive);
  }

  const age = daysBetween(date, options.today);
  if (age < 0) return fail(`Dive #${dive} opens on ${formatDiveDate(date)}, which hasn't come yet in New York.`);
  if (age >= KRILLION_KEEP_DAYS) {
    return fail(`Dive #${dive} was on ${formatDiveDate(date)}. The site keeps only the last ${KRILLION_KEEP_DAYS} days.`);
  }

  return {
    ok: true,
    dive,
    points,
    depth: points * KRILLION_METRES_PER_POINT,
    date,
    rounds: savedRounds,
    betterThan: null,
    warnings,
  };
}
