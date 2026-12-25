import type { Metadata } from "next";
import Link from "next/link";
import { SearchButton } from "@/components/shell/search-button";
import "./not-found.css";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

const LINKS = [
  { label: "The desk", href: "/" },
  { label: "Projects", href: "/projects" },
  { label: "Courses", href: "/coursework" },
  { label: "Consulting", href: "/fbc" },
  { label: "Greece 2026", href: "/greece-2026" },
];

/**
 * A 404 as a shadow board: the painted outlines that show where each tool
 * hangs. Every outline has its object except one, the page you asked for.
 */
export default function NotFound() {
  return (
    <main className="nf4">
      <div className="nf4-copy">
        <p className="nf4-kicker">FIG. 404 / Shadow board</p>
        <h1 className="nf4-title">Nothing hangs here.</h1>
        <p className="nf4-body">
          The link may be old, or the address has a typo.{" "}
          <SearchButton className="nf4-search">Search every page, course, and document</SearchButton> or pick something
          that is on the board:
        </p>
        <ul className="nf4-links">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href}>{l.label}</Link>
            </li>
          ))}
        </ul>
      </div>
      <figure className="nf4-board" aria-hidden="true">
        <svg viewBox="0 0 520 400">
          {/* Outlines with their objects in place. */}
          <g className="nf4-filled">
            <rect x="36" y="40" width="120" height="164" rx="9" />
            <rect x="196" y="40" width="92" height="128" rx="7" />
            <circle cx="380" cy="104" r="58" />
            <rect x="36" y="244" width="250" height="38" rx="6" />
            <rect x="470" y="40" width="14" height="250" rx="6" />
          </g>
          <g className="nf4-objects">
            <rect x="36" y="40" width="120" height="164" rx="9" className="nf4-card nf4-card--yellow" />
            <rect x="196" y="40" width="92" height="128" rx="7" className="nf4-card nf4-card--red" />
            <circle cx="380" cy="104" r="58" className="nf4-ball" />
            <rect x="36" y="244" width="250" height="38" rx="6" className="nf4-rule" />
            <rect x="470" y="40" width="14" height="250" rx="6" className="nf4-pencil" />
          </g>
          {/* The one outline with nothing on it. */}
          <rect x="316" y="214" width="124" height="150" rx="10" className="nf4-missing" />
          <text x="378" y="294" textAnchor="middle" className="nf4-q">
            ?
          </text>
        </svg>
      </figure>
    </main>
  );
}
