import { describeDive, krillionToday, parseKrillion } from "@/lib/now/krillion";
import { isCurve, isShare, saveKrillionEntry, type KrillionEntry } from "@/lib/now/krillion-store";
import { isOwnerKey, ownerKeySet } from "@/lib/now/owner";
import { redisConfigured } from "@/lib/now/redis";

/**
 * POST /api/krillion: the owner logs a Krillion dive, from /log or an iOS
 * Shortcut. Takes JSON (or a form) with:
 *
 *   key   OWNER_KEY
 *   text  Krillion's share text, or just the points ("435", "435 pts", "4,350 m"),
 *         or the text on a screenshot of the results screen
 *   dive  optional dive number, when the text has none
 *   betterThan, curve  optional, off the results screen: the share of the day's players it beat (0 to 100), and the
 *         day's curve of scores (8 to 141 heights from 0 to 100, evenly spaced from 0 to 700 points)
 *
 * Every answer is JSON with `ok` and a `message` worth showing as is.
 * 200: saved (also `entry`, `previous` and `warnings`). 400: couldn't read the
 * text. 401: wrong key. 503: the site has no key or no storage yet. 502: storage
 * didn't answer.
 */

const MAX_BODY_CHARS = 16_000;

type Body = Record<string, unknown>;

function reply(status: number, body: { ok: boolean; message: string } & Record<string, unknown>): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}

/** The request's fields, or null when the body can't be read. */
async function readBody(request: Request): Promise<Body | null> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_CHARS) return null;
  const type = (request.headers.get("content-type") ?? "").toLowerCase();
  try {
    if (type.includes("multipart/form-data")) {
      const form = await request.formData();
      return Object.fromEntries([...form.entries()].filter(([, value]) => typeof value === "string"));
    }
    const raw = await request.text();
    if (raw.length > MAX_BODY_CHARS) return null;
    if (type.includes("application/x-www-form-urlencoded")) return Object.fromEntries(new URLSearchParams(raw));
    if (!raw.trim()) return {};
    const value: unknown = JSON.parse(raw);
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Body) : null;
  } catch {
    return null;
  }
}

/** The optional dive number: null when absent, undefined when it can't be read. */
function readDive(value: unknown): number | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  const dive = typeof value === "number" ? value : typeof value === "string" ? Number(value.trim().replace(/^#/, "")) : NaN;
  return Number.isSafeInteger(dive) && dive >= 1 ? dive : undefined;
}

/** An optional field: null when absent, undefined when it isn't what it should be. */
function readOptional<T>(value: unknown, is: (value: unknown) => value is T): T | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  return is(value) ? value : undefined;
}

export async function POST(request: Request) {
  const body = await readBody(request);

  // Said on its own, or a right key looks wrong.
  if (!ownerKeySet()) {
    return reply(503, { ok: false, message: "The site has no key yet: add OWNER_KEY to the Vercel project and redeploy." });
  }
  // The key comes first, so nothing else is revealed without it.
  if (!isOwnerKey(body?.key)) return reply(401, { ok: false, message: "That key doesn't match." });
  if (!body) return reply(400, { ok: false, message: 'Send JSON like {"key": "...", "text": "435"}.' });
  if (!redisConfigured()) {
    return reply(503, { ok: false, message: "Storage isn't set up yet: add Upstash Redis to the Vercel project and redeploy." });
  }

  const text = typeof body.text === "string" ? body.text : typeof body.text === "number" ? String(body.text) : "";
  const dive = readDive(body.dive);
  if (dive === undefined) return reply(400, { ok: false, message: "The dive should be a whole number, like 160." });

  const betterThan = readOptional(body.betterThan, isShare);
  if (betterThan === undefined) return reply(400, { ok: false, message: "betterThan should be a number from 0 to 100." });
  const curve = readOptional(body.curve, isCurve);
  if (curve === undefined) return reply(400, { ok: false, message: "The curve should be 8 to 141 numbers from 0 to 100." });

  const parsed = parseKrillion(text, { today: krillionToday(), dive });
  if (!parsed.ok) return reply(400, { ok: false, message: parsed.error });

  const entry: KrillionEntry = {
    dive: parsed.dive,
    points: parsed.points,
    depth: parsed.depth,
    date: parsed.date,
    loggedAt: new Date().toISOString(),
    rounds: parsed.rounds,
    betterThan: betterThan ?? parsed.betterThan,
    curve,
  };

  let saved: Awaited<ReturnType<typeof saveKrillionEntry>>;
  try {
    saved = await saveKrillionEntry(entry);
  } catch (error) {
    console.warn(`[now] Saving a Krillion dive failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return reply(502, { ok: false, message: "Couldn't reach storage. Try again in a minute." });
  }

  const notes = [`Saved ${describeDive(entry)}.`];
  if (saved.previous && saved.previous.points !== entry.points) {
    notes.push(`It replaces the ${saved.previous.points} logged earlier for that dive.`);
  }
  if (!saved.isLatest) notes.push("A newer dive is already logged, so the laptop keeps showing that one.");
  notes.push(...parsed.warnings);

  return reply(200, {
    ok: true,
    message: notes.join(" "),
    entry,
    previous: saved.previous,
    warnings: parsed.warnings,
  });
}
