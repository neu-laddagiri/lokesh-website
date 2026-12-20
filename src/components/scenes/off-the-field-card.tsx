"use client";

import { useRef, useState, type ReactNode } from "react";

/**
 * The referee's yellow card. It turns over in 3D to show the record printed
 * on its back. aria-pressed always matches the side that is showing.
 *
 * - Mouse: hovering turns it over for a look and leaving turns it back. A
 *   click keeps it turned over (most people click as they arrive, while it is
 *   already turning); a later click turns it back.
 * - Touch: a tap turns it over or back.
 * - Keyboard: focus lifts the card and draws the ring; Enter or Space turns
 *   it. Turning it on focus alone would make a screen reader hear "pressed"
 *   before anything was pressed.
 *
 * The record is ordinary text beside the button, not inside it, so screen
 * readers read it whichever side is up. Without scripts, CSS turns the card on
 * hover and focus instead (see off-the-field.css).
 */
export function RefereeCard({ back, label }: { back: ReactNode; label: string }) {
  const [flipped, setFlipped] = useState(false);
  /** True while the card is turned over only because the pointer is on it. */
  const peeking = useRef(false);

  const peekStart = () => {
    if (flipped) return;
    peeking.current = true;
    setFlipped(true);
  };
  const peekEnd = () => {
    if (!peeking.current) return;
    peeking.current = false;
    setFlipped(false);
  };
  const press = () => {
    if (peeking.current) {
      // Already turning over under the pointer: keep it that way.
      peeking.current = false;
      return;
    }
    setFlipped((value) => !value);
  };

  return (
    <div
      className="oft-card"
      data-flipped={flipped ? "" : undefined}
      data-oft-scene=""
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") peekStart();
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") peekEnd();
      }}
    >
      <button type="button" className="oft-card__hit" aria-pressed={flipped} aria-label={label} onClick={press} />
      <div className="oft-card__lift">
        <div className="oft-card__tilt">
          <div className="oft-card__flip">
            <div className="oft-face oft-face--front" aria-hidden="true" />
            <div className="oft-face oft-face--back">{back}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
