"use client";

import { useEffect, useState } from "react";

/*
 * What the home page laptop shows on its screen: what I'm listening to on Spotify and my Krillion dive of the day,
 * from /api/now (see src/app/api/now). Either half is null when there is nothing to show, or nothing came back; the
 * screen says which.
 */

export type { KrillionNow as NowKrillion, NowPayload as Now, SpotifyNow as NowSpotify } from "@/lib/now/types";
import type { NowPayload as Now, SpotifyNow as NowSpotify } from "@/lib/now/types";

export const SPOTIFY_GREEN = "#1ed760";
/** Spotify's icon (Simple Icons, CC0), on a 24 x 24 grid: its rules ask for it beside anything shown from Spotify. */
export const SPOTIFY_PATH =
  "M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z";

/** My Krillion friend invite: a click on the screen's Krillion half adds me (@lilkeesh) as a friend. */
export const KRILLION_URL = "https://krillion.io/friends#invite=9096f8f4ee3a192a00cdae43261989855630cc5da7191f05e735a50f8e8ad6b4";
export const KRILLION_HANDLE = "lilkeesh";
/** My Spotify profile, for a click on the Spotify half before the site is connected (then /api/now's link wins). */
export const SPOTIFY_PROFILE_URL = "https://open.spotify.com/user/314xrzw22klh5f52xltqhhea3ge4";
export const KRILLION_MAX = { points: 700, depth: 7000 } as const;

const DOWN: Now = { spotify: null, krillion: null, down: { spotify: true, krillion: true } };
/** How long an answer may take, in ms. */
const PATIENCE = 10_000;

/** Why a half is empty: the first answer is still on its way, its source didn't answer, or there is nothing to show. */
export type Empty = "asking" | "down" | "nothing";
export const whyEmpty = (now: Now | null, half: "spotify" | "krillion"): Empty => (!now ? "asking" : now.down?.[half] ? "down" : "nothing");

function valid(x: unknown): x is Now {
  return typeof x === "object" && x !== null && "spotify" in x && "krillion" in x;
}

/** Reads /api/now while `on`, again every `every` ms. Null until the first answer; a later failure keeps the last one. */
export function useNow(on: boolean, every = 30_000): Now | null {
  const [now, setNow] = useState<Now | null>(null);
  useEffect(() => {
    if (!on) return;
    let live = true;
    let timer = 0;
    const read = async () => {
      try {
        const r = await fetch("/api/now", { cache: "no-store", signal: AbortSignal.timeout(PATIENCE) });
        const j: unknown = r.ok ? await r.json() : null;
        if (live) setNow((prev) => (valid(j) ? j : (prev ?? DOWN)));
      } catch {
        if (live) setNow((prev) => prev ?? DOWN);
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

/** "86%", to two decimals near the top as Krillion writes it. */
export const share = (p: number) => `${p >= 99.5 ? p.toFixed(2) : Math.round(p)}%`;

/** "4,230" */
export const n = (v: number) => v.toLocaleString("en-US");
