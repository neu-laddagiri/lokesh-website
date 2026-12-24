/**
 * The owner's key (env OWNER_KEY) guards the Spotify connect link and the
 * Krillion log. Server only.
 */

import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/** The short-lived cookie that carries the Spotify sign-in's state from /login to /callback. */
export const SPOTIFY_STATE_COOKIE = "spotify_oauth_state";
export const SPOTIFY_STATE_COOKIE_PATH = "/api/spotify";
export const SPOTIFY_STATE_TTL_SECONDS = 600;

function ownerKey(): string {
  return (process.env.OWNER_KEY ?? "").trim();
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

/** Whether the server has a key at all: without one, no key can match. */
export function ownerKeySet(): boolean {
  return ownerKey() !== "";
}

/** Constant-time check of a submitted key. False whenever OWNER_KEY isn't set. */
export function isOwnerKey(candidate: unknown): boolean {
  const expected = ownerKey();
  if (!expected || typeof candidate !== "string") return false;
  const given = candidate.trim();
  if (!given) return false;
  // Hashing first gives both sides the same length, so the compare can't leak it.
  return timingSafeEqual(digest(given), digest(expected));
}

function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(digest(a), digest(b));
}

function sign(value: string): string {
  return createHmac("sha256", `spotify-oauth-state:${ownerKey()}`).update(value).digest("base64url");
}

/**
 * A fresh OAuth state, and the cookie that vouches for it. The cookie is
 * signed with OWNER_KEY, so only a sign-in that started with the right key
 * can finish: a cookie someone sets by hand won't verify.
 */
export function createOAuthState(ttlSeconds: number): { state: string; cookie: string } {
  const state = randomBytes(24).toString("base64url");
  const expires = Math.floor(Date.now() / 1000) + ttlSeconds;
  return { state, cookie: `${state}.${expires}.${sign(`${state}.${expires}`)}` };
}

export function checkOAuthState(cookie: string | undefined, state: string | null): boolean {
  if (!ownerKey() || !cookie || !state) return false;
  const [cookieState, expiresText, signature, ...extra] = cookie.split(".");
  if (!cookieState || !expiresText || !signature || extra.length > 0) return false;
  const expires = Number(expiresText);
  if (!Number.isSafeInteger(expires) || expires < Date.now() / 1000) return false;
  if (!safeEqual(signature, sign(`${cookieState}.${expires}`))) return false;
  return safeEqual(cookieState, state);
}
