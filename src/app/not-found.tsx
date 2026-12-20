import type { Metadata } from "next";
import Link from "next/link";
import { Scramble } from "@/components/motion/scramble";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

const LINKS = [
  { label: "Home", href: "/" },
  { label: "Projects", href: "/projects" },
  { label: "Courses", href: "/coursework" },
  { label: "Consulting", href: "/fbc" },
  { label: "Greece 2026", href: "/greece-2026" },
];

/** A 404 drawn as an outlier: the page you asked for landed outside the interval. */
export default function NotFound() {
  return (
    <main className="wrap nf">
      <p className="nf-code">
        <Scramble text="404" className="pnum" />
      </p>
      <h1 className="nf-title">This page landed outside the interval.</h1>
      <figure className="nf-fig" aria-hidden>
        <svg viewBox="0 0 600 120" className="fig">
          <line x1="20" x2="580" y1="80" y2="80" className="fig-axis" />
          <g className="fig-ci">
            <line x1="120" x2="330" y1="50" y2="50" />
            <line x1="120" x2="120" y1="40" y2="60" />
            <line x1="330" x2="330" y1="40" y2="60" />
          </g>
          <circle cx="225" cy="50" r="7" className="fig-pt" />
          <text x="225" y="106" textAnchor="middle" className="fig-note">
            every page that exists
          </text>
          <circle cx="520" cy="50" r="7" className="nf-outlier" />
          <text x="520" y="28" textAnchor="middle" className="fig-note">
            you are here
          </text>
        </svg>
      </figure>
      <p className="nf-body">
        The link may be old, or the address has a typo. Press <kbd>/</kbd> to search every page, course, and
        document, or start from one of these:
      </p>
      <ul className="nf-links">
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} transitionTypes={["nav-back"]} className="btn-quiet">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
