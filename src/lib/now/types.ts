/**
 * The JSON that GET /api/now returns for the laptop screen on the home page.
 * Each half is null when its source isn't set up, isn't connected, or has
 * nothing to show; `down` tells those apart from a source that didn't answer.
 * Safe to import from client code (types only).
 */

import type { KrillionRound } from "./krillion";

export type NowPayload = {
  spotify: SpotifyNow | null;
  krillion: KrillionNow | null;
  /** The halves that are null because their source didn't answer this time. */
  down?: { spotify?: true; krillion?: true };
};

/** One half of the payload as its source hands it to the route. */
export type NowPart<T> = {
  value: T | null;
  /** False when the source failed this time, so the answer is cached only briefly. */
  ok: boolean;
};

/**
 * playing and paused: the track Spotify has loaded right now.
 * recent: nothing is playing (or a podcast or an ad is), so the last track he played.
 */
export type SpotifyStatus = "playing" | "paused" | "recent";

export type SpotifyNow = {
  status: SpotifyStatus;
  track: string;
  artists: string[];
  album: string;
  /** Album art through the site's own proxy (/api/now/art?src=...), so a canvas can draw it. Null when the track has none. */
  art: string | null;
  /**
   * Spotify's rules: show the Spotify logo with this content, and link it
   * back to Spotify with these URLs.
   */
  trackUrl: string;
  /** One URL per entry in `artists`, in the same order. */
  artistUrls: string[];
  /** His Spotify profile. */
  profileUrl: string;
  /** playing and paused: the position when the site asked. While playing, add Date.now() - Date.parse(fetchedAt). */
  progressMs?: number;
  durationMs?: number;
  /** When the site asked Spotify (ISO 8601). Responses are cached at the edge for up to a minute. */
  fetchedAt: string;
};

export type KrillionNow = {
  /** Krillion's dive number for that day. */
  dive: number;
  /** 0 to 700. */
  points: number;
  /** Metres: points x 10, so 0 to 7,000. */
  depth: number;
  /** The dive's day, YYYY-MM-DD on the New York calendar (Krillion's day turns over at midnight there). */
  date: string;
  /** True when `date` is today in New York. */
  isToday: boolean;
  /** The seven rounds in order, read from the share text's emoji row. Null when he typed only his points. */
  rounds: KrillionRound[] | null;
  /** The share of that day's players he beat (0 to 100), when it was logged from the results screen. */
  betterThan: number | null;
  /** That day's curve of scores: heights from 0 to 100, evenly spaced from 0 to 700 points. Null when it isn't known. */
  curve: number[] | null;
};
