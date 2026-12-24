/**
 * Krillion dives in Redis. Server only.
 *
 * Each dive is stored under its day (now:krillion:day:YYYY-MM-DD) and expires
 * once it's 60 days old, so the last 60 days stay. now:krillion:latest holds a
 * copy of the newest day's entry, which is what the laptop screen shows.
 */

import {
  addDays,
  dateStartUtc,
  isIsoDate,
  isKrillionRound,
  KRILLION_KEEP_DAYS,
  KRILLION_MAX_POINTS,
  krillionToday,
  type KrillionRound,
} from "./krillion";
import { parseStored, redisCommand, redisConfigured, redisPipeline } from "./redis";
import type { KrillionNow, NowPart } from "./types";

export type KrillionEntry = {
  dive: number;
  points: number;
  depth: number;
  date: string;
  loggedAt: string;
  rounds: KrillionRound[] | null;
  /** The share of the day's players it beat, and the day's curve of scores (see KrillionNow). */
  betterThan: number | null;
  curve: number[] | null;
};

const DAY_PREFIX = "now:krillion:day:";
const LATEST_KEY = "now:krillion:latest";

/** A percentage, or a height on the day's curve. */
export const isShare = (value: unknown): value is number => typeof value === "number" && value >= 0 && value <= 100;
/** The day's curve: enough readings to draw one, and no more than Krillion's own chart could show. */
export const isCurve = (value: unknown): value is number[] => Array.isArray(value) && value.length >= 8 && value.length <= 141 && value.every(isShare);

function isEntry(value: unknown): value is KrillionEntry {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.dive === "number" &&
    typeof entry.points === "number" &&
    entry.points >= 0 &&
    entry.points <= KRILLION_MAX_POINTS &&
    typeof entry.depth === "number" &&
    isIsoDate(entry.date) &&
    typeof entry.loggedAt === "string" &&
    (entry.rounds === null || entry.rounds === undefined || (Array.isArray(entry.rounds) && entry.rounds.every(isKrillionRound))) &&
    (entry.betterThan === null || entry.betterThan === undefined || isShare(entry.betterThan)) &&
    (entry.curve === null || entry.curve === undefined || isCurve(entry.curve))
  );
}

/**
 * Saves a dive under its day and moves "latest" to it unless a newer day is already there. Copied, a result has its
 * rounds; read off the screen, how it compares with the day's players. Logged both ways, with the same points, it keeps
 * both.
 */
export async function saveKrillionEntry(entry: KrillionEntry): Promise<{ previous: KrillionEntry | null; isLatest: boolean }> {
  const dayKey = `${DAY_PREFIX}${entry.date}`;
  const [previousRaw, latestRaw] = await redisPipeline([
    ["GET", dayKey],
    ["GET", LATEST_KEY],
  ]);
  const previous = parseStored(previousRaw, isEntry);
  const latest = parseStored(latestRaw, isEntry);
  const isLatest = !latest || entry.date >= latest.date;

  // Gone once the dive is 60 days old: a little after midnight in New York on that day.
  const expiresAt = Math.floor((dateStartUtc(addDays(entry.date, KRILLION_KEEP_DAYS)) + 6 * 3_600_000) / 1000);
  const earlier = previous?.points === entry.points ? previous : null;
  const json = JSON.stringify({
    ...entry,
    rounds: entry.rounds ?? earlier?.rounds ?? null,
    betterThan: entry.betterThan ?? earlier?.betterThan ?? null,
    curve: entry.curve ?? earlier?.curve ?? null,
  });
  const commands: (string | number)[][] = [["SET", dayKey, json, "EXAT", expiresAt]];
  if (isLatest) commands.push(["SET", LATEST_KEY, json]);
  await redisPipeline(commands);
  return { previous, isLatest };
}

/** The newest logged dive for /api/now. */
export async function getKrillionNow(now: Date = new Date()): Promise<NowPart<KrillionNow>> {
  if (!redisConfigured()) return { value: null, ok: true };
  try {
    const entry = parseStored(await redisCommand("GET", LATEST_KEY), isEntry);
    if (!entry) return { value: null, ok: true };
    return {
      value: {
        dive: entry.dive,
        points: entry.points,
        depth: entry.depth,
        date: entry.date,
        loggedAt: entry.loggedAt,
        isToday: entry.date === krillionToday(now),
        rounds: entry.rounds ?? null,
        betterThan: entry.betterThan ?? null,
        curve: entry.curve ?? null,
      },
      ok: true,
    };
  } catch (error) {
    console.warn(`[now] Krillion read failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return { value: null, ok: false };
  }
}
