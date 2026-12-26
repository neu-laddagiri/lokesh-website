import type { Metadata } from "next";
import Link from "next/link";
import { ShadowBoard } from "@/components/not-found/shadow-board";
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

/** A 404 as a shadow board: every outline has its object except one, the page you asked for. */
export default function NotFound() {
  return (
    <main className="nf4">
      <div className="nf4-copy">
        <p className="nf4-kicker">FIG. 404 / Shadow board</p>
        <h1 className="nf4-title">
          <span>Nothing</span> <span>hangs here</span>
        </h1>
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
      <ShadowBoard />
    </main>
  );
}
