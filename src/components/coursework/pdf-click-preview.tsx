"use client";

import { useState } from "react";

/**
 * A PDF preview that costs nothing until asked for. The iframe (and so the
 * browser PDF viewer and the file download) only mounts after the Preview
 * button is pressed. Fill a sized, dark container with it.
 */
export function PdfClickPreview({
  src,
  title,
  label,
}: {
  src: string;
  /** Accessible title of the embedded document. */
  title: string;
  /** Short visible name shown on the card. Defaults to the title. */
  label?: string;
}) {
  const [loaded, setLoaded] = useState(false);

  if (loaded) {
    return <iframe src={src} title={title} className="h-full w-full" />;
  }

  const name = label ?? title;

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-5 text-center">
      <svg
        width="28"
        height="28"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className="text-[#86868b]"
      >
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
      </svg>
      <p className="line-clamp-2 text-[13px] font-medium leading-snug tracking-[-0.01em] text-[#d2d2d7]">
        {name}
      </p>
      <button
        type="button"
        onClick={() => setLoaded(true)}
        className="rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-white/20"
      >
        Preview<span className="sr-only"> {name}</span>
      </button>
      <p className="text-[11.5px] text-[#86868b]">Loads the PDF viewer here.</p>
    </div>
  );
}
