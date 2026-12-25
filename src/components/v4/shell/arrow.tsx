const SIGN = { out: "↗", next: "→", back: "←", up: "↑", down: "↓" } as const;

/** The arrow at the end of a link: it leans the way it points while the link is pointed at or focused (v4-kit.css). */
export function Arrow({ to }: { to: keyof typeof SIGN }) {
  return (
    <span className="arw" data-to={to} aria-hidden="true">
      {SIGN[to]}
    </span>
  );
}
