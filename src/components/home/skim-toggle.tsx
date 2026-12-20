"use client";

import { useEffect, useState } from "react";
import { isSkim, toggleSkim } from "@/components/shell/skim";

/**
 * "Skim in 30 seconds": hides the prose and keeps the headlines, sample
 * sizes, roles, and contact. A floating pill offers the way back from
 * anywhere on the page.
 */
export function SkimToggle() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    const sync = () => setOn(isSkim());
    window.addEventListener("site:skim", sync);
    // Arriving from the palette on another page: /?skim=1 starts in skim mode.
    if (new URLSearchParams(window.location.search).get("skim") === "1" && !isSkim()) toggleSkim();
    return () => {
      window.removeEventListener("site:skim", sync);
      document.documentElement.removeAttribute("data-skim");
    };
  }, []);

  return (
    <>
      <button type="button" className="skim-btn press" aria-pressed={on} onClick={() => toggleSkim()}>
        <span aria-hidden className="skim-icon">
          <span />
          <span />
          <span />
        </span>
        {on ? "Show everything" : "Skim it in 30 seconds"}
      </button>
      {on ? (
        <div className="skim-pill" role="status">
          <span>Skim mode: headlines and numbers only.</span>
          <button type="button" className="skim-pill-btn press" onClick={() => toggleSkim()}>
            Show everything
          </button>
        </div>
      ) : null}
    </>
  );
}
