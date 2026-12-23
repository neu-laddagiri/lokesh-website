"use client";

import Link from "next/link";
import { useEffect } from "react";
import "./not-found.css";

const LINKS = [
  { label: "The desk", href: "/" },
  { label: "Projects", href: "/projects" },
  { label: "Courses", href: "/coursework" },
  { label: "Consulting", href: "/fbc" },
  { label: "Greece 2026", href: "/greece-2026" },
];

/**
 * A page that broke while it rendered: the 404's layout, a way to try again, and the pages that still work.
 * Production never shows the error's own message (Next replaces it), so the copy stays general.
 */
export default function PageError({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="nf4">
      <div className="nf4-copy">
        <p className="nf4-kicker">FIG. 500 / Dropped</p>
        <h1 className="nf4-title">Something fell off the desk.</h1>
        <p className="nf4-body">
          This page hit an error while it loaded. Try it again, or go to a page that is still on the desk:
        </p>
        <p style={{ margin: "22px 0 24px" }}>
          <button type="button" className="dk-btn dk-btn--primary" onClick={() => unstable_retry()}>
            Try again
          </button>
        </p>
        <ul className="nf4-links">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href}>{l.label}</Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
