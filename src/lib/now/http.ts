/** Small helpers for the /api/now, /api/spotify and /api/krillion handlers. Server only. */

import { NextResponse } from "next/server";

const HOST_PATTERN = /^(?:[a-z0-9.-]+|\[[0-9a-f:.]+\])(?::\d{1,5})?$/i;

function firstValue(header: string | null): string | null {
  const value = header?.split(",")[0]?.trim();
  return value ? value : null;
}

/**
 * The origin the visitor actually used, like https://www.lokeshaddagiri.com or
 * http://127.0.0.1:3000. Next's own request URL says "localhost" in
 * development whatever the browser typed, and Spotify needs the exact address.
 */
export function publicOrigin(request: Request): string {
  const url = new URL(request.url);
  const host = firstValue(request.headers.get("x-forwarded-host")) ?? firstValue(request.headers.get("host"));
  const proto = firstValue(request.headers.get("x-forwarded-proto"));
  const protocol = proto === "https" || proto === "http" ? proto : url.protocol.replace(/:$/, "");
  if (!host || !HOST_PATTERN.test(host)) return url.origin;
  return `${protocol}://${host.toLowerCase()}`;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Headers for anything that must never be cached or indexed. */
export const PRIVATE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
} as const;

/**
 * A plain, self-contained HTML page (no scripts, no outside files) for the
 * Spotify connect steps. `body` must already be escaped.
 */
export function htmlPage(title: string, body: string, status = 200): NextResponse {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(title)}</title>
<style>
  :root { color-scheme: light dark; --ink: #131313; --mat: #e8e6df; --muted: #55534d; }
  @media (prefers-color-scheme: dark) { :root { --ink: #efece5; --mat: #111214; --muted: #a3a19b; } }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: var(--mat); color: var(--ink);
    font: 17px/1.55 system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { max-width: 34rem; padding: 32px 24px; }
  .kicker { font-size: 15px; color: var(--muted); margin: 0 0 12px; }
  h1 { margin: 0 0 16px; font-size: 32px; line-height: 1.05; }
  code { font: 14px ui-monospace, monospace; overflow-wrap: anywhere; }
  a { color: inherit; }
  label { display: block; margin: 24px 0 8px; font-weight: 600; }
  input, button { box-sizing: border-box; width: 100%; height: 50px; border: 1.5px solid var(--ink); border-radius: 4px; font: inherit; }
  input { padding: 0 14px; background: transparent; color: inherit; }
  button { margin-top: 12px; background: var(--ink); color: var(--mat); font-weight: 650; cursor: pointer; }
  :focus-visible { outline: 3px solid var(--ink); outline-offset: 3px; }
</style>
</head>
<body>
<main>
<p class="kicker">Now playing on lokeshaddagiri.com</p>
<h1>${escapeHtml(title)}</h1>
${body}
</main>
</body>
</html>`;
  return new NextResponse(html, {
    status,
    headers: { ...PRIVATE_HEADERS, "Content-Type": "text/html; charset=utf-8" },
  });
}
