import { connection, type NextRequest } from "next/server";

/**
 * GET /api/now/art?src=https://i.scdn.co/image/...: Spotify album art served
 * from the site's own origin, so the laptop screen's canvas can draw it
 * without CORS trouble. Only images on Spotify's image host pass.
 */

const MAX_BYTES = 2 * 1024 * 1024;
const IMAGE_PATH = /^\/image\/[A-Za-z0-9]{16,64}$/;
const IMAGE_TYPE = /^image\/(?:jpeg|png|webp|gif|avif)$/;

/** The art URL rebuilt from its checked parts, or null when it isn't Spotify art. */
function spotifyArtUrl(src: string | null): string | null {
  if (!src || src.length > 300) return null;
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.hostname !== "i.scdn.co" || url.port || url.username || url.password) return null;
  if (!IMAGE_PATH.test(url.pathname)) return null;
  return `https://i.scdn.co${url.pathname}`;
}

function refuse(status: number, message: string): Response {
  return new Response(message, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

export async function GET(request: NextRequest) {
  await connection();

  const source = spotifyArtUrl(request.nextUrl.searchParams.get("src"));
  if (!source) return refuse(400, "Only Spotify album art (https://i.scdn.co/image/...) is served here.");

  let upstream: Response;
  try {
    upstream = await fetch(source, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000) });
  } catch {
    return refuse(502, "Spotify's image server didn't answer.");
  }
  if (!upstream.ok) return refuse(upstream.status === 404 ? 404 : 502, "Spotify's image server didn't send the image.");

  const type = (upstream.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!IMAGE_TYPE.test(type)) return refuse(502, "Spotify's image server didn't send an image.");
  if (Number(upstream.headers.get("content-length") ?? 0) > MAX_BYTES) return refuse(502, "That image is too large.");
  const bytes = await upstream.arrayBuffer();
  if (bytes.byteLength > MAX_BYTES) return refuse(502, "That image is too large.");

  return new Response(bytes, {
    headers: {
      "Content-Type": type,
      // Spotify never changes the image behind a URL, so browsers and the edge can keep it for a year.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Robots-Tag": "noindex",
    },
  });
}
