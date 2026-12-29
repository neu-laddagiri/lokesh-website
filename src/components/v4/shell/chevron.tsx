/**
 * The arrow on a row that opens: down while it is closed, turned over once it is open. It reads the row's own
 * aria-expanded (or its <details>), so it can't say anything else than the row does (v4-kit.css).
 */
export function Chevron() {
  return (
    <svg className="chev" viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
      <path d="M3 5.6 8 10.6l5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
