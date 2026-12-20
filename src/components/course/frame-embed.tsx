"use client";

import { useState } from "react";

/**
 * An interactive embed (a Knight Lab StoryMap, or another https frame) that
 * costs nothing until asked for: a framed card with a load button, and a
 * link to open it in its own tab either way.
 */
export function FrameEmbed({ title, src, publicUrl }: { title: string; src: string; publicUrl?: string }) {
  const [loaded, setLoaded] = useState(false);
  const host = (() => {
    try {
      return new URL(publicUrl ?? src).host;
    } catch {
      return "";
    }
  })();

  return (
    <figure className="crs-frame">
      <div className="crs-frame-bar" aria-hidden>
        <span />
        <span />
        <span />
        <p>{host}</p>
      </div>
      <div className="crs-frame-body">
        {loaded ? (
          <iframe src={src} title={title} className="h-full w-full" loading="lazy" allow="fullscreen" />
        ) : (
          <div className="crs-frame-cover">
            <p className="crs-frame-title">{title}</p>
            <button type="button" className="btn-primary press" onClick={() => setLoaded(true)}>
              Load the interactive map
            </button>
            <p className="crs-frame-note">It loads here, from {host}.</p>
          </div>
        )}
      </div>
      <figcaption className="crs-frame-cap">
        <a href={publicUrl ?? src} target="_blank" rel="noopener noreferrer">
          Open it in a new tab
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </figcaption>
    </figure>
  );
}
