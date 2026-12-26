import Link from "next/link";
import type { CaseLink } from "@/lib/project-cases";

/**
 * A project's link: a PDF or another site opens in a new tab and a workbook downloads (both said for screen readers), a
 * page of this site comes with the forward transition. Its own module, so a project page can use it without loading the
 * index's animation library.
 */
export function EntryLink({ link, className }: { link: CaseLink; className?: string }) {
  if (link.href.endsWith(".xlsx")) {
    return (
      <a href={link.href} download className={className}>
        {link.label}
        <span className="sr-only"> (Excel file, downloads)</span>
      </a>
    );
  }
  if (link.href.endsWith(".pdf")) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" className={className}>
        {link.label}
        <span className="sr-only"> (PDF, opens in a new tab)</span>
      </a>
    );
  }
  if (link.href.startsWith("/")) {
    return (
      <Link href={link.href} transitionTypes={["nav-forward"]} className={className}>
        {link.label}
      </Link>
    );
  }
  return (
    <a href={link.href} target="_blank" rel="noopener noreferrer" className={className}>
      {link.label}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
