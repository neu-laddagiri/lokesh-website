import { connection, type NextRequest, type NextResponse } from "next/server";
import { escapeHtml, htmlPage, publicOrigin } from "@/lib/now/http";
import { checkOAuthState, SPOTIFY_STATE_COOKIE, SPOTIFY_STATE_COOKIE_PATH } from "@/lib/now/owner";
import { redisConfigured } from "@/lib/now/redis";
import {
  exchangeSpotifyCode,
  fetchSpotifyProfile,
  saveSpotifyAuthorization,
  spotifyAuthExpiry,
  spotifyCredentials,
  type TokenGrant,
} from "@/lib/now/spotify";

/**
 * GET /api/spotify/callback: where Spotify's sign-in page returns. Checks the
 * state against the signed cookie from /api/spotify/login, trades the code
 * for tokens, reads his profile link, stores the sign-in in Redis, and says
 * when Spotify will end it.
 */

const LONG_DATE = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  month: "long",
  day: "numeric",
  year: "numeric",
});

function reason(error: unknown): string {
  return error instanceof Error ? error.message : "unknown error";
}

export async function GET(request: NextRequest) {
  await connection();

  const params = request.nextUrl.searchParams;
  const origin = publicOrigin(request);
  const startAgain = `<p>Start again at <code>${escapeHtml(origin)}/api/spotify/login?key=</code> followed by your key.</p>`;

  // Whatever happens, the state cookie has done its job.
  const finish = (response: NextResponse): NextResponse => {
    response.cookies.set(SPOTIFY_STATE_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      path: SPOTIFY_STATE_COOKIE_PATH,
      maxAge: 0,
    });
    return response;
  };

  const denied = params.get("error");
  if (denied) {
    return finish(
      htmlPage("Spotify didn't connect", `<p>Spotify answered <code>${escapeHtml(denied)}</code>, so nothing changed.</p>${startAgain}`, 400),
    );
  }

  const code = params.get("code");
  if (!code || !checkOAuthState(request.cookies.get(SPOTIFY_STATE_COOKIE)?.value, params.get("state"))) {
    return finish(
      htmlPage(
        "This sign-in can't finish",
        `<p>The link is more than ten minutes old, or it didn't start at /api/spotify/login on this address.</p>${startAgain}`,
        400,
      ),
    );
  }

  if (!spotifyCredentials() || !redisConfigured()) {
    return finish(
      htmlPage(
        "Not set up",
        "<p>Spotify's keys or the Redis store went missing since the sign-in started. Check the environment variables.</p>",
        503,
      ),
    );
  }

  let grant: TokenGrant;
  try {
    grant = await exchangeSpotifyCode(code, `${origin}/api/spotify/callback`);
  } catch (error) {
    return finish(
      htmlPage("Spotify refused the sign-in", `<p>Spotify said: <code>${escapeHtml(reason(error))}</code></p>${startAgain}`, 502),
    );
  }

  let profile: Awaited<ReturnType<typeof fetchSpotifyProfile>>;
  try {
    profile = await fetchSpotifyProfile(grant.accessToken);
  } catch (error) {
    return finish(
      htmlPage(
        "Spotify wouldn't share the profile",
        `<p>The sign-in worked, but reading the profile failed: <code>${escapeHtml(reason(error))}</code></p><p>Spotify's Personal tier needs a Premium account for the app's owner.</p>${startAgain}`,
        502,
      ),
    );
  }

  let authorizedAt: string;
  try {
    authorizedAt = (await saveSpotifyAuthorization(grant, profile.profileUrl)).authorizedAt;
  } catch (error) {
    console.warn(`[now] Saving the Spotify sign-in failed: ${reason(error)}`);
    return finish(htmlPage("Couldn't save the sign-in", `<p>Redis didn't take it: <code>${escapeHtml(reason(error))}</code></p>${startAgain}`, 502));
  }

  const ends = LONG_DATE.format(spotifyAuthExpiry(authorizedAt));
  const who = profile.displayName ? ` as <strong>${escapeHtml(profile.displayName)}</strong>` : "";
  return finish(
    htmlPage(
      "Spotify is connected",
      `<p>Connected${who}. The laptop on the home page now shows what you're playing, or what you played last.</p>
<p>Spotify ends this sign-in on <strong>${escapeHtml(ends)}</strong>, six months from today, and refreshing doesn't extend it. Sign in again before then at <code>${escapeHtml(origin)}/api/spotify/login?key=</code> followed by your key. Each sign-in starts a new six months.</p>
<p><a href="/">Back to the desk</a></p>`,
    ),
  );
}
