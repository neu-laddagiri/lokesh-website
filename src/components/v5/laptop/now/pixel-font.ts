import { VT323 } from "next/font/google";
import { useEffect, useState } from "react";

/** Krillion's typeface, for its half of the laptop's screen. Fetched only when that screen is about to be painted. */
const vt323 = VT323({ weight: "400", subsets: ["latin"], display: "swap", preload: false });

export const PIXEL_FONT = vt323.style.fontFamily;

/** The font's name once it is here, or once it clearly isn't coming (the painter then gets its fallback); null before. */
export function usePixelFont(): string | null {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    const done = () => {
      if (live) setReady(true);
    };
    const late = window.setTimeout(done, 4000);
    document.fonts.load(`40px ${PIXEL_FONT}`, "KRILLION 0123456789").then(done, done);
    return () => {
      live = false;
      window.clearTimeout(late);
    };
  }, []);
  return ready ? PIXEL_FONT : null;
}
