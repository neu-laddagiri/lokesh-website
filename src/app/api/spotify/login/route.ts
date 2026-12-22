import { connection, NextResponse, type NextRequest } from "next/server";
import { escapeHtml, htmlPage, PRIVATE_HEADERS, publicOrigin } from "@/lib/now/http";
import {
  createOAuthState,
  isOwnerKey,
  SPOTIFY_STATE_COOKIE,
  SPOTIFY_STATE_COOKIE_PATH,
  SPOTIFY_STATE_TTL_SECONDS,
} from "@/lib/now/owner";
import { redisConfigured } from "@/lib/now/redis";
import { SPOTIFY_SCOPES, spotifyCredentials } from "@/lib/now/spotify";

/**
 * GET /api/spotify/login?key=OWNER_KEY: the owner's link to connect Spotify.
 * Checks the key, then sends him to Spotify's sign-in page, which returns to
 * /api/spotify/callback on the same address.
 */
export async function GET(request: NextRequest) {
  await connection();

  const origin = new URL(publicOrigin(request));
  if (origin.hostname === "localhost") {
    // Spotify won't send anyone back to "localhost", so carry on at 127.0.0.1, where the state cookie will live.
    const loopback = `${origin.protocol}//127.0.0.1${origin.port ? `:${origin.port}` : ""}`;
    const target = new URL(`${request.nextUrl.pathname}${request.nextUrl.search}`, loopback);
    return NextResponse.redirect(target, { status: 307, headers: PRIVATE_HEADERS });
  }

  if (!isOwnerKey(request.nextUrl.searchParams.get("key"))) {
    return htmlPage(
      "Wrong key",
      "<p>That key doesn't match <code>OWNER_KEY</code>. Open <code>/api/spotify/login?key=</code> followed by the key set in Vercel, or in <code>.env.local</code> on this computer.</p>",
      401,
    );
  }

  const credentials = spotifyCredentials();
  if (!credentials) {
    return htmlPage(
      "Spotify isn't set up",
      "<p>Set <code>SPOTIFY_CLIENT_ID</code> and <code>SPOTIFY_CLIENT_SECRET</code>, then redeploy (or restart the dev server).</p>",
      503,
    );
  }
  if (!redisConfigured()) {
    return htmlPage(
      "Storage isn't set up",
      "<p>Add Upstash Redis to the Vercel project (it sets <code>KV_REST_API_URL</code> and <code>KV_REST_API_TOKEN</code>), then redeploy.</p>",
      503,
    );
  }

  const isLoopback = origin.hostname === "127.0.0.1" || origin.hostname === "[::1]";
  if (origin.protocol !== "https:" && !isLoopback) {
    return htmlPage(
      "Use HTTPS",
      `<p>Spotify only returns to HTTPS addresses, or to 127.0.0.1 on this computer. This page was opened at <code>${escapeHtml(origin.origin)}</code>.</p>`,
      400,
    );
  }

  const { state, cookie } = createOAuthState(SPOTIFY_STATE_TTL_SECONDS);
  const authorize = new URL("https://accounts.spotify.com/authorize");
  authorize.search = new URLSearchParams({
    client_id: credentials.clientId,
    response_type: "code",
    redirect_uri: `${origin.origin}/api/spotify/callback`,
    scope: SPOTIFY_SCOPES,
    state,
    show_dialog: "true",
  }).toString();

  const response = NextResponse.redirect(authorize, { status: 302, headers: PRIVATE_HEADERS });
  response.cookies.set(SPOTIFY_STATE_COOKIE, cookie, {
    httpOnly: true,
    secure: origin.protocol === "https:",
    sameSite: "lax",
    path: SPOTIFY_STATE_COOKIE_PATH,
    maxAge: SPOTIFY_STATE_TTL_SECONDS,
  });
  return response;
}
