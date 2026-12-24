import Image from "next/image";
import type { Deliverable } from "@/lib/course-schema";
import { DOC_PAGES } from "./doc-pages";

/**
 * Pages of the documents I submitted, as sheets of paper under the list. Each opens its file at that page. A document's
 * first sheet carries its title; the others only their page.
 */
export function DocSheets({ docs }: { docs: readonly Deliverable[] }) {
  const sheets = docs.flatMap((doc) => {
    const d = DOC_PAGES[doc.href];
    return d ? d.sheets.map((sheet, i) => ({ doc, sheet, of: d.pages, first: i === 0 })) : [];
  });
  if (!sheets.length) return null;
  return (
    <ul className="crs-sheets">
      {sheets.map(({ doc, sheet, of, first }) => (
        <li key={sheet.src} className="crs-sheet" data-wide={sheet.w > sheet.h || undefined}>
          <a href={sheet.n > 1 ? `${doc.href}#page=${sheet.n}` : doc.href} target="_blank" rel="noopener noreferrer">
            <Image src={sheet.src} alt="" width={sheet.w} height={sheet.h} unoptimized className="crs-sheet-page" />
            <span className="crs-sheet-cap">
              <span className={first ? "crs-sheet-title" : "sr-only"}>{doc.title}</span>
              {of > 1 ? (
                <span className="crs-sheet-n">
                  <span className="sr-only">, </span>Page {sheet.n} of {of}
                </span>
              ) : null}
              <span className="sr-only"> (PDF, opens in a new tab)</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
