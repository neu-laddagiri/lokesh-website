"use client";

/** Where on screen something was clicked open. */
export type Point = { x: number; y: number };

/** The middle of the button that was clicked, or null when it was pressed from the keyboard. */
export function clickedAt(event: React.MouseEvent<HTMLElement>): Point | null {
  if (event.detail === 0) return null;
  const r = event.currentTarget.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** Opens the site's search from anywhere on a page. The header listens for it (v4-header.tsx). */
export function SearchButton({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <button type="button" className={className} onClick={(e) => window.dispatchEvent(new CustomEvent("site:search", { detail: clickedAt(e) }))}>
      {children}
    </button>
  );
}
