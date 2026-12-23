"use client";

/**
 * The last resort, for an error in the root layout itself: it replaces the whole document, so it brings its own
 * html, body and plain styles, and nothing from the site's shell.
 */
export default function GlobalError({ unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#e8e6df", color: "#131313", font: "16px/1.5 system-ui, sans-serif" }}>
        <title>Something went wrong | Lokesh Addagiri</title>
        <main style={{ maxWidth: 460, padding: 24 }}>
          <h1 style={{ margin: "0 0 12px", fontSize: 32, lineHeight: 1.1 }}>Something went wrong.</h1>
          <p style={{ margin: "0 0 20px" }}>The site hit an error while it loaded. Try again, or start from the home page.</p>
          <p style={{ display: "flex", gap: 10, margin: 0 }}>
            <button
              type="button"
              onClick={() => unstable_retry()}
              style={{ height: 46, padding: "0 18px", border: "1.5px solid #131313", borderRadius: 4, background: "#131313", color: "#e8e6df", font: "600 15px system-ui, sans-serif", cursor: "pointer" }}
            >
              Try again
            </button>
            {/* A full page load on purpose: the app's own navigation is what failed. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ display: "inline-flex", alignItems: "center", height: 46, padding: "0 18px", border: "1.5px solid #131313", borderRadius: 4, color: "#131313", textDecoration: "none", fontWeight: 600 }}>
              Home page
            </a>
          </p>
        </main>
      </body>
    </html>
  );
}
