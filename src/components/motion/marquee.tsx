type MarqueeProps = {
  children: React.ReactNode;
  /** Seconds for one full loop. */
  seconds?: number;
  label: string;
  className?: string;
};

/**
 * A slow, CSS-only ticker. The first copy is the accessible one; the second
 * exists only to close the loop and is hidden from assistive tech. Hover or
 * keyboard focus pauses it, and it stops for reduced motion.
 */
export function Marquee({ children, seconds = 48, label, className = "" }: MarqueeProps) {
  return (
    <div
      className={`marquee ${className}`}
      style={{ "--marquee-dur": `${seconds}s` } as React.CSSProperties}
      role="region"
      aria-label={label}
    >
      <div className="marquee__track">{children}</div>
      <div className="marquee__track" aria-hidden>
        {children}
      </div>
    </div>
  );
}
