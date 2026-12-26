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

/** Spotify won't send anyone back to "localhost", so carry on at 127.0.0.1, where the state cookie will live. */
function toLoopback(request: NextRequest): NextResponse | null {
  const origin = new URL(publicOrigin(request));
  if (origin.hostname !== "localhost") return null;
  const loopback = `${origin.protocol}//127.0.0.1${origin.port ? `:${origin.port}` : ""}`;
  return NextResponse.redirect(new URL(request.nextUrl.pathname, loopback), { status: 307, headers: PRIVATE_HEADERS });
}

/** The key is typed, or filled in by the browser: in the address it would stay in the history and in server logs. */
function keyPage(wrong: boolean): NextResponse {
  return htmlPage(
    "Connect Spotify",
    `<p>This page is for the site's owner. The key is <code>OWNER_KEY</code>, as set in Vercel.</p>
${wrong ? '<p id="wrong" role="alert"><strong>That key doesn\'t match. Try again.</strong></p>' : ""}
<form method="post" action="/api/spotify/login">
<label for="key">Owner key</label>
<input id="key" name="key" type="password" autocomplete="current-password" required autofocus${wrong ? ' aria-invalid="true" aria-describedby="wrong"' : ""}>
<button type="submit">Continue to Spotify</button>
</form>`,
    wrong ? 401 : 200,
  );
}

/** GET /api/spotify/login: where the owner types the key to connect Spotify. */
export async function GET(request: NextRequest) {
  await connection();
  return toLoopback(request) ?? keyPage(false);
}

/**
 * POST /api/spotify/login: checks the key, then sends him to Spotify's sign-in page, which returns to
 * /api/spotify/callback on the same address.
 */
export async function POST(request: NextRequest) {
  await connection();

  const elsewhere = toLoopback(request);
  if (elsewhere) return elsewhere;
  const origin = new URL(publicOrigin(request));

  const form = await request.formData().catch(() => null);
  if (!isOwnerKey(form?.get("key"))) return keyPage(true);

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

  // 303: the form was posted, Spotify's page is fetched.
  const response = NextResponse.redirect(authorize, { status: 303, headers: PRIVATE_HEADERS });
  response.cookies.set(SPOTIFY_STATE_COOKIE, cookie, {
    httpOnly: true,
    secure: origin.protocol === "https:",
    sameSite: "lax",
    path: SPOTIFY_STATE_COOKIE_PATH,
    maxAge: SPOTIFY_STATE_TTL_SECONDS,
  });
  return response;
}
