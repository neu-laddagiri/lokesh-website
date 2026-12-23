import Link from "next/link";
import type { CaseLink } from "@/lib/project-cases";

/**
 * A project's link: a PDF or another site opens in a new tab (said for screen readers), a page of this site with the
 * forward transition. Its own module, so a project page can use it without loading the index's animation library.
 */
export function EntryLink({ link }: { link: CaseLink }) {
  if (link.href.endsWith(".pdf")) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer">
        {link.label}
        <span className="sr-only"> (PDF, opens in a new tab)</span>
      </a>
    );
  }
  if (link.href.startsWith("/")) {
    return (
      <Link href={link.href} transitionTypes={["nav-forward"]}>
        {link.label}
      </Link>
    );
  }
  return (
    <a href={link.href} target="_blank" rel="noopener noreferrer">
      {link.label}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
