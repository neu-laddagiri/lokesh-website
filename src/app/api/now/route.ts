import { connection } from "next/server";
import { getKrillionNow } from "@/lib/now/krillion-store";
import { getSpotifyNow } from "@/lib/now/spotify";
import type { NowPayload } from "@/lib/now/types";

/**
 * GET /api/now: what the laptop screen on the home page shows, the Spotify
 * track and the newest Krillion dive. See src/lib/now/types.ts for the shape.
 *
 * The edge keeps a good answer for 15 seconds and may serve it for 45 more
 * while it fetches the next, so visitors share one call to Spotify. When a
 * source fails, the answer is kept for 5 seconds only.
 */
export async function GET() {
  // Always run at request time, never at build.
  await connection();

  const [spotify, krillion] = await Promise.all([getSpotifyNow(), getKrillionNow()]);
  const healthy = spotify.ok && krillion.ok;
  const payload: NowPayload = { spotify: spotify.value, krillion: krillion.value };
  if (!healthy) {
    payload.down = {
      ...(!spotify.ok && !spotify.value && { spotify: true }),
      ...(!krillion.ok && !krillion.value && { krillion: true }),
    };
  }

  return Response.json(payload, {
    headers: {
      "Cache-Control": healthy
        ? "public, max-age=0, s-maxage=15, stale-while-revalidate=45"
        : "public, max-age=0, s-maxage=5",
      "X-Robots-Tag": "noindex",
    },
  });
}
