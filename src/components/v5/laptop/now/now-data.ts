"use client";

import { useEffect, useState } from "react";

/*
 * What the home page laptop shows on its screen: what I'm listening to on Spotify and my Krillion dive of the day,
 * from /api/now (see src/app/api/now). Either half is null when it isn't available (not connected, nothing logged,
 * the request failed); the screen then says so plainly.
 */

export type { KrillionNow as NowKrillion, NowPayload as Now, SpotifyNow as NowSpotify } from "@/lib/now/types";
import type { NowPayload as Now, SpotifyNow as NowSpotify } from "@/lib/now/types";

/** My Krillion friend invite: a click on the screen's Krillion half adds me (@lilkeesh) as a friend. */
export const KRILLION_URL = "https://krillion.io/friends#invite=9096f8f4ee3a192a00cdae43261989855630cc5da7191f05e735a50f8e8ad6b4";
export const KRILLION_HANDLE = "lilkeesh";
/** My Spotify profile, for a click on the Spotify half before the site is connected (then /api/now's link wins). */
export const SPOTIFY_PROFILE_URL = "https://open.spotify.com/user/314xrzw22klh5f52xltqhhea3ge4";
export const KRILLION_MAX = { points: 700, depth: 7000 } as const;

const EMPTY: Now = { spotify: null, krillion: null };

function valid(x: unknown): x is Now {
  return typeof x === "object" && x !== null && "spotify" in x && "krillion" in x;
}

/** Reads /api/now while `on`, again every `every` ms. Keeps the last good answer. */
export function useNow(on: boolean, every = 30_000): Now | null {
  const [now, setNow] = useState<Now | null>(null);
  useEffect(() => {
    if (!on) return;
    let live = true;
    let timer = 0;
    const read = async () => {
      try {
        const r = await fetch("/api/now", { cache: "no-store" });
        const j: unknown = r.ok ? await r.json() : null;
        if (live) setNow((prev) => (valid(j) ? j : (prev ?? EMPTY)));
      } catch {
        if (live) setNow((prev) => prev ?? EMPTY);
      }
      if (live && !document.hidden) timer = window.setTimeout(read, every);
    };
    const onShow = () => {
      if (!document.hidden && live) {
        window.clearTimeout(timer);
        void read();
      }
    };
    void read();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      live = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [on, every]);
  return now;
}

/** "3:07" */
export function clock(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** How far into the track it is now, moving on from the server's reading while it plays. */
export function progressNow(s: NowSpotify, at = Date.now()) {
  if (s.progressMs === undefined || !s.durationMs) return null;
  const moved = s.status === "playing" ? Math.max(0, at - Date.parse(s.fetchedAt)) : 0;
  return Math.min(s.durationMs, s.progressMs + moved);
}

/** "Dec 22" from "2026-12-22". */
export function shortDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/** "4,230" */
export const n = (v: number) => v.toLocaleString("en-US");
