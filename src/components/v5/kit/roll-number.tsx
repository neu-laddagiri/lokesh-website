"use client";

import "./roll-number.css";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

/**
 * A number that rolls to its new value digit by digit, like an odometer, instead of swapping. Each digit is a
 * column of 0 to 9 moved with a transform; other characters ($, -, ., M) stay put. The accessible text is the
 * plain value. Reduced motion jumps.
 */
export function RollNumber({ value, className }: { value: string; className?: string }) {
  return (
    <span className={className ? `rnum ${className}` : "rnum"}>
      <span className="sr-only">{value}</span>
      <span className="rnum__glyphs" aria-hidden="true">
        {[...value].map((ch, i) =>
          /\d/.test(ch) ? (
            <span key={`${value.length - i}`} className="rnum__digit">
              <span className="rnum__strip" style={{ translate: `0 ${-Number(ch) * 1.1}em` }}>
                {DIGITS.map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </span>
            </span>
          ) : (
            <span key={`${value.length - i}`} className="rnum__char">
              {ch}
            </span>
          ),
        )}
      </span>
    </span>
  );
}
