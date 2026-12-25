"use client";

/** Opens the site's search from anywhere on a page. The header listens for it (v4-header.tsx). */
export function SearchButton({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event("site:search"))}>
      {children}
    </button>
  );
}
