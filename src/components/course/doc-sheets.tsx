import Image from "next/image";
import type { Deliverable } from "@/lib/course-schema";
import { DOC_PAGES } from "./doc-pages";
import { SheetList } from "./sheet-list";

/**
 * Pages of the documents I submitted, as sheets of paper under the list. Each opens its document on a reading desk at
 * that page (reader/), or its PDF where scripts don't run. A document's first sheet carries its title; the others only
 * their page.
 */
export function DocSheets({ docs }: { docs: readonly Deliverable[] }) {
  const shown = docs.flatMap((doc) => {
    const d = DOC_PAGES[doc.href];
    return d ? [{ href: doc.href, title: doc.title, pages: d.pages, sheets: d.sheets }] : [];
  });
  if (!shown.length) return null;
  const many = shown.some((doc) => doc.pages > 1);
  return (
    <SheetList docs={shown} say={many ? "Press a page to leaf through its document here." : "Press it to see it large."}>
      {shown.flatMap(({ href, title, pages, sheets }) =>
        sheets.map((sheet, i) => (
          <li key={sheet.src} className="crs-sheet" data-wide={sheet.w > sheet.h || undefined} data-many={pages > 1 || undefined}>
            <a href={sheet.n > 1 ? `${href}#page=${sheet.n}` : href} target="_blank" rel="noopener noreferrer" data-doc={href} data-page={sheet.n} aria-haspopup="dialog">
              <span className="crs-sheet-paper">
                <Image src={sheet.src} alt="" width={sheet.w} height={sheet.h} unoptimized className="crs-sheet-page" />
              </span>
              <span className="crs-sheet-cap">
                <span className={i === 0 ? "crs-sheet-title" : "sr-only"}>{title}</span>
                {pages > 1 ? (
                  <span className="crs-sheet-n">
                    <span className="sr-only">, </span>Page {sheet.n} of {pages}
                  </span>
                ) : null}
              </span>
            </a>
          </li>
        )),
      )}
    </SheetList>
  );
}
