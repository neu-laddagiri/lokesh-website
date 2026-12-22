/**
 * Spotify for the laptop screen: what he's playing, or what he played last.
 * Server only.
 *
 * The owner connects once at /api/spotify/login?key=OWNER_KEY. Redis keeps
 * the refresh token (and Spotify's replacement, whenever it rotates one), plus
 * an access token until two minutes before it expires. Spotify ends a sign-in
 * six months after it's given and refreshing doesn't extend it, so when
 * Spotify answers invalid_grant the site treats the account as disconnected
 * and stops asking until he signs in again.
 */

import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { parseStored, redisCommand, redisConfigured, redisPipeline } from "./redis";
import type { NowPart, SpotifyNow } from "./types";

const ACCOUNTS = "https://accounts.spotify.com";
const API = "https://api.spotify.com/v1";
const TIMEOUT_MS = 5000;

/** Read access to the current track and the recently played list, nothing more. */
export const SPOTIFY_SCOPES = "user-read-currently-playing user-read-recently-played";
/** Spotify ends a sign-in this many months after it's given. */
export const SPOTIFY_AUTH_MONTHS = 6;

const KEYS = {
  auth: "now:spotify:auth",
  token: "now:spotify:token",
  backoff: "now:spotify:backoff",
  last: "now:spotify:last",
  lock: "now:spotify:refresh-lock",
} as const;

/** How old a saved answer may be and still stand in while Spotify is unreachable. */
const LAST_GOOD_MAX_AGE_MS = 10 * 60_000;

type StoredAuth = {
  refreshToken: string | null;
  authorizedAt: string;
  profileUrl: string | null;
  scope: string | null;
  disconnectedAt?: string;
  disconnectReason?: string;
};

type StoredToken = { accessToken: string; expiresAt: number };

export type TokenGrant = { accessToken: string; expiresIn: number; refreshToken: string | null; scope: string | null };

type Credentials = { clientId: string; clientSecret: string };

/** A failed call to Spotify. `code` is the OAuth error (like invalid_grant); `retryAfter` is in seconds. */
export class SpotifyError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly retryAfter: number | null;

  constructor(message: string, status: number, code: string | null = null, retryAfter: number | null = null) {
    super(message);
    this.name = "SpotifyError";
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

/** The refresh token stopped working, so the account counts as disconnected. */
class SpotifyDisconnected extends Error {
  constructor() {
    super("Spotify sign-in ended");
    this.name = "SpotifyDisconnected";
  }
}

export function spotifyCredentials(): Credentials | null {
  const clientId = process.env.SPOTIFY_CLIENT_ID?.trim();
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

/** When Spotify ends a sign-in given at `authorizedAt`: six calendar months on. */
export function spotifyAuthExpiry(authorizedAt: string): Date {
  const start = new Date(authorizedAt);
  const target = new Date(start);
  target.setUTCDate(1);
  target.setUTCMonth(target.getUTCMonth() + SPOTIFY_AUTH_MONTHS);
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(start.getUTCDate(), lastDay));
  return target;
}

// ---------- Small readers for Spotify's JSON ----------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function wholeNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.round(value) : undefined;
}

function isStoredAuth(value: unknown): value is StoredAuth {
  return isRecord(value) && typeof value.authorizedAt === "string";
}

function isStoredToken(value: unknown): value is StoredToken {
  return isRecord(value) && typeof value.accessToken === "string" && typeof value.expiresAt === "number";
}

function isSpotifyNow(value: unknown): value is SpotifyNow {
  return isRecord(value) && typeof value.track === "string" && typeof value.fetchedAt === "string";
}

/** A link to Spotify for a track, album, artist or user, or null. Only open.spotify.com links pass. */
function spotifyLink(item: unknown, kind: "track" | "album" | "artist" | "user"): string | null {
  if (!isRecord(item)) return null;
  const external = isRecord(item.external_urls) ? text(item.external_urls.spotify) : null;
  if (external?.startsWith("https://open.spotify.com/")) return external;
  const id = text(item.id);
  return id && /^[A-Za-z0-9._-]+$/.test(id) ? `https://open.spotify.com/${kind}/${encodeURIComponent(id)}` : null;
}

/**
 * Spotify's image URLs. The same image id serves from i.scdn.co and from the
 * image-cdn-*.spotifycdn.com hosts, so every one is rewritten to i.scdn.co,
 * the only host the art proxy fetches from.
 */
const SPOTIFY_IMAGE = /^https:\/\/(?:i\.scdn\.co|image-cdn-[a-z0-9]+\.spotifycdn\.com)\/image\/([A-Za-z0-9]{16,64})$/;

/** The largest album image Spotify offers (640 px), as a same-origin proxy URL. */
function albumArt(album: Record<string, unknown> | null): string | null {
  const images = album && Array.isArray(album.images) ? album.images : [];
  let best: { url: string; width: number } | null = null;
  for (const image of images) {
    if (!isRecord(image)) continue;
    const id = SPOTIFY_IMAGE.exec(text(image.url) ?? "")?.[1];
    if (!id) continue;
    const width = wholeNumber(image.width) ?? 0;
    if (!best || width > best.width) best = { url: `https://i.scdn.co/image/${id}`, width };
  }
  return best ? `/api/now/art?src=${encodeURIComponent(best.url)}` : null;
}

type TrackFields = Pick<
  SpotifyNow,
  "track" | "artists" | "album" | "art" | "trackUrl" | "artistUrls" | "albumUrl" | "durationMs"
>;

/** A music track Spotify can link to. Podcasts, ads and local files come back null. */
function readTrack(item: unknown): TrackFields | null {
  if (!isRecord(item) || item.is_local === true) return null;
  if (item.type !== undefined && item.type !== "track") return null;
  const track = text(item.name);
  const trackUrl = spotifyLink(item, "track");
  if (!track || !trackUrl) return null;

  const artists: string[] = [];
  const artistUrls: string[] = [];
  for (const artist of Array.isArray(item.artists) ? item.artists : []) {
    const name = isRecord(artist) ? text(artist.name) : null;
    if (!name) continue;
    artists.push(name);
    artistUrls.push(spotifyLink(artist, "artist") ?? trackUrl);
  }

  const album = isRecord(item.album) ? item.album : null;
  return {
    track,
    artists,
    album: (album && text(album.name)) ?? "",
    art: albumArt(album),
    trackUrl,
    artistUrls,
    albumUrl: spotifyLink(album, "album") ?? trackUrl,
    durationMs: wholeNumber(item.duration_ms),
  };
}

// ---------- Talking to Spotify ----------

function retryAfterSeconds(response: Response): number | null {
  const header = response.headers.get("retry-after");
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(1, Math.ceil(seconds));
  const date = Date.parse(header);
  return Number.isFinite(date) ? Math.max(1, Math.ceil((date - Date.now()) / 1000)) : null;
}

async function tokenRequest(credentials: Credentials, params: Record<string, string>): Promise<TokenGrant> {
  const basic = Buffer.from(`${credentials.clientId}:${credentials.clientSecret}`).toString("base64");
  let response: Response;
  try {
    response = await fetch(`${ACCOUNTS}/api/token`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams(params),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new SpotifyError(`token request failed (${error instanceof Error ? error.name : "network error"})`, 0);
  }
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const code = isRecord(data) ? text(data.error) : null;
    throw new SpotifyError(`token request answered ${response.status}${code ? ` ${code}` : ""}`, response.status, code, retryAfterSeconds(response));
  }
  const accessToken = isRecord(data) ? text(data.access_token) : null;
  const expiresIn = isRecord(data) ? wholeNumber(data.expires_in) : undefined;
  if (!isRecord(data) || !accessToken || !expiresIn) throw new SpotifyError("token answer was incomplete", 502);
  return { accessToken, expiresIn, refreshToken: text(data.refresh_token), scope: text(data.scope) };
}

async function apiGet(path: string, accessToken: string): Promise<{ status: number; data: unknown }> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new SpotifyError(`${path} failed (${error instanceof Error ? error.name : "network error"})`, 0);
  }
  if (response.status === 204) return { status: 204, data: null };
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = isRecord(data) && isRecord(data.error) ? text(data.error.message) : null;
    throw new SpotifyError(
      `${path} answered ${response.status}${message ? `: ${message}` : ""}`,
      response.status,
      null,
      retryAfterSeconds(response),
    );
  }
  return { status: response.status, data };
}

/** Trades the code from Spotify's sign-in page for tokens. */
export async function exchangeSpotifyCode(code: string, redirectUri: string): Promise<TokenGrant> {
  const credentials = spotifyCredentials();
  if (!credentials) throw new SpotifyError("SPOTIFY_CLIENT_ID or SPOTIFY_CLIENT_SECRET isn't set", 503);
  return tokenRequest(credentials, { grant_type: "authorization_code", code, redirect_uri: redirectUri });
}

/** His profile link and display name, from /v1/me. */
export async function fetchSpotifyProfile(accessToken: string): Promise<{ profileUrl: string | null; displayName: string | null }> {
  const { data } = await apiGet("/me", accessToken);
  if (!isRecord(data)) return { profileUrl: null, displayName: null };
  return {
    profileUrl: spotifyLink(data, "user"),
    displayName: text(data.display_name) ?? text(data.id),
  };
}

/** Stores a new sign-in, replacing any earlier one. */
export async function saveSpotifyAuthorization(grant: TokenGrant, profileUrl: string | null): Promise<StoredAuth> {
  if (!grant.refreshToken) throw new SpotifyError("Spotify sent no refresh token", 502);
  const auth: StoredAuth = {
    refreshToken: grant.refreshToken,
    authorizedAt: new Date().toISOString(),
    profileUrl,
    scope: grant.scope,
  };
  const token: StoredToken = { accessToken: grant.accessToken, expiresAt: Date.now() + grant.expiresIn * 1000 };
  await redisPipeline([
    ["SET", KEYS.auth, JSON.stringify(auth)],
    ["SET", KEYS.token, JSON.stringify(token), "PX", tokenTtlMs(grant.expiresIn)],
    ["DEL", KEYS.backoff, KEYS.last],
  ]);
  return auth;
}

/** Keep an access token in Redis until two minutes before Spotify expires it. */
function tokenTtlMs(expiresIn: number): number {
  return Math.max(30_000, expiresIn * 1000 - 120_000);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Deletes the refresh lock, but only if this request still holds it. */
const RELEASE_LOCK = `if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("del", KEYS[1]) else return 0 end`;

async function storeWithRetry(commands: (string | number)[][]): Promise<void> {
  try {
    await redisPipeline(commands);
  } catch {
    await redisPipeline(commands);
  }
}

/** A stored access token that still has more than 30 seconds left, other than one Spotify just refused. */
function usable(token: StoredToken | null, refused: string | null): token is StoredToken {
  return Boolean(token && token.accessToken !== refused && token.expiresAt - Date.now() > 30_000);
}

/**
 * A fresh access token from the refresh token. `refused` is an access token
 * Spotify just turned down, if any. One request refreshes at a time: when
 * Spotify rotates the refresh token the old one stops working, so two
 * refreshes racing could otherwise sign the site out.
 */
async function refreshAccessToken(credentials: Credentials, refused: string | null): Promise<string> {
  const lockId = randomUUID();
  const locked = await redisCommand<string | null>("SET", KEYS.lock, lockId, "NX", "PX", 15_000);
  if (locked !== "OK") {
    // Another request is refreshing; use its token when it lands.
    for (let attempt = 0; attempt < 10; attempt++) {
      await sleep(300);
      const token = parseStored(await redisCommand("GET", KEYS.token), isStoredToken);
      if (usable(token, refused)) return token.accessToken;
    }
    throw new SpotifyError("another request is still refreshing the token", 503);
  }

  try {
    // Read again under the lock: a request that just finished may have stored a new token, or a rotated refresh token.
    const [authRaw, tokenRaw] = await redisCommand<unknown[]>("MGET", KEYS.auth, KEYS.token);
    const stored = parseStored(tokenRaw, isStoredToken);
    if (usable(stored, refused)) return stored.accessToken;
    let current = parseStored(authRaw, isStoredAuth);
    if (!current?.refreshToken) throw new SpotifyDisconnected();

    let grant: TokenGrant;
    try {
      grant = await tokenRequest(credentials, { grant_type: "refresh_token", refresh_token: current.refreshToken });
    } catch (error) {
      if (!(error instanceof SpotifyError) || error.code !== "invalid_grant") throw error;
      // Before signing out, check that a new sign-in didn't land in the meantime.
      const latest = parseStored(await redisCommand("GET", KEYS.auth), isStoredAuth);
      if (latest?.refreshToken && latest.refreshToken !== current.refreshToken) {
        current = latest;
        grant = await tokenRequest(credentials, { grant_type: "refresh_token", refresh_token: latest.refreshToken });
      } else {
        const disconnected: StoredAuth = {
          ...current,
          refreshToken: null,
          disconnectedAt: new Date().toISOString(),
          disconnectReason: "invalid_grant",
        };
        await redisPipeline([
          ["SET", KEYS.auth, JSON.stringify(disconnected)],
          ["DEL", KEYS.token, KEYS.last],
        ]);
        console.warn("[now] Spotify answered invalid_grant; the site is disconnected until the owner signs in again.");
        throw new SpotifyDisconnected();
      }
    }

    const token: StoredToken = { accessToken: grant.accessToken, expiresAt: Date.now() + grant.expiresIn * 1000 };
    const commands: (string | number)[][] = [["SET", KEYS.token, JSON.stringify(token), "PX", tokenTtlMs(grant.expiresIn)]];
    if (grant.refreshToken && grant.refreshToken !== current.refreshToken) {
      // Spotify rotated the refresh token and retired the old one. The six months still count from authorizedAt.
      commands.push(["SET", KEYS.auth, JSON.stringify({ ...current, refreshToken: grant.refreshToken })]);
    }
    await storeWithRetry(commands);
    return token.accessToken;
  } finally {
    await redisCommand("EVAL", RELEASE_LOCK, 1, KEYS.lock, lockId).catch(() => undefined);
  }
}

async function readPlayback(accessToken: string, profileUrl: string): Promise<SpotifyNow | null> {
  const fetchedAt = new Date().toISOString();

  const current = await apiGet("/me/player/currently-playing", accessToken);
  if (current.status === 200 && isRecord(current.data)) {
    const playing = current.data;
    const kind = playing.currently_playing_type;
    const track = kind === undefined || kind === "track" ? readTrack(playing.item) : null;
    if (track) {
      return {
        status: playing.is_playing === true ? "playing" : "paused",
        ...track,
        profileUrl,
        progressMs: wholeNumber(playing.progress_ms),
        fetchedAt,
      };
    }
  }

  // Nothing playing, or a podcast, an ad or a local file: show the last track he played.
  const recent = await apiGet("/me/player/recently-played?limit=1", accessToken);
  const item = isRecord(recent.data) && Array.isArray(recent.data.items) ? recent.data.items[0] : null;
  const track = isRecord(item) ? readTrack(item.track) : null;
  if (!isRecord(item) || !track) return null;
  return {
    status: "recent",
    ...track,
    profileUrl,
    playedAt: text(item.played_at) ?? undefined,
    fetchedAt,
  };
}

function lastGood(last: SpotifyNow | null): SpotifyNow | null {
  if (!last) return null;
  const age = Date.now() - Date.parse(last.fetchedAt);
  return age >= 0 && age <= LAST_GOOD_MAX_AGE_MS ? last : null;
}

/** Saves the answer as the stand-in for later failures, after the response is sent. */
function keepLastGood(value: SpotifyNow | null): void {
  const write = async () => {
    try {
      if (value) await redisCommand("SET", KEYS.last, JSON.stringify(value), "EX", 86_400);
      else await redisCommand("DEL", KEYS.last);
    } catch {
      // Only a stand-in; the next answer tries again.
    }
  };
  try {
    after(write);
  } catch {
    // Outside a request (a script or a test) there's no "after": write now.
    void write();
  }
}

/**
 * What he's playing now, or played last. Null when Spotify isn't set up or
 * connected. When Spotify is down or rate limiting, the last answer from the
 * past ten minutes stands in (with its own fetchedAt), marked not ok.
 */
export async function getSpotifyNow(): Promise<NowPart<SpotifyNow>> {
  const credentials = spotifyCredentials();
  if (!credentials || !redisConfigured()) return { value: null, ok: true };

  let auth: StoredAuth | null;
  let cached: StoredToken | null;
  let backoff: unknown;
  let last: SpotifyNow | null;
  try {
    const values = await redisCommand<unknown[]>("MGET", KEYS.auth, KEYS.token, KEYS.backoff, KEYS.last);
    auth = parseStored(values[0], isStoredAuth);
    cached = parseStored(values[1], isStoredToken);
    backoff = values[2];
    last = parseStored(values[3], isSpotifyNow);
  } catch (error) {
    console.warn(`[now] Redis read failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return { value: null, ok: false };
  }

  if (!auth?.refreshToken) return { value: null, ok: true };
  // Spotify asked the site to wait (a 429 with Retry-After).
  if (backoff) return { value: lastGood(last), ok: false };

  const profileUrl = auth.profileUrl ?? "https://open.spotify.com/";
  try {
    let accessToken = usable(cached, null) ? cached.accessToken : await refreshAccessToken(credentials, null);
    let value: SpotifyNow | null;
    try {
      value = await readPlayback(accessToken, profileUrl);
    } catch (error) {
      if (!(error instanceof SpotifyError) || error.status !== 401) throw error;
      // The access token stopped working early: refresh once and try again.
      accessToken = await refreshAccessToken(credentials, accessToken);
      value = await readPlayback(accessToken, profileUrl);
    }
    keepLastGood(value);
    return { value, ok: true };
  } catch (error) {
    if (error instanceof SpotifyDisconnected) return { value: null, ok: true };
    if (error instanceof SpotifyError && error.status === 429) {
      const seconds = Math.min(Math.max(error.retryAfter ?? 30, 1), 3600);
      await redisCommand("SET", KEYS.backoff, "1", "EX", seconds).catch(() => undefined);
    }
    console.warn(`[now] Spotify unavailable: ${error instanceof Error ? error.message : "unknown error"}`);
    return { value: lastGood(last), ok: false };
  }
}
