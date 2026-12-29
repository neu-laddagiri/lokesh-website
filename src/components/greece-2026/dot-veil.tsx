"use client";

import { useEffect, useRef, useState } from "react";

/** From one dot to the next, in px, along a row; the rows are half that apart, every other one shifted by half a step. */
const PITCH = 13;
/** A dot this big, in steps, touches the ones around it on all sides: the paper between them is gone. */
const FULL = 0.54;
/** How much of its time a photo spends on where a dot is, and on how light the photo is there; the rest a dot grows. */
const WHERE = 0.4;
const LIGHT = 0.26;

/** Px of the canvas to one of the page: dots need no more, and a phone's three would be four times the work. */
const SHARP = 1.5;

type Dot = { x: number; y: number; from: number };

/** One round dot, stamped at every size: a graphics chip takes thousands of these, but not one shape of a thousand circles. */
let stamp: HTMLCanvasElement | null = null;
function dotStamp() {
  if (stamp) return stamp;
  stamp = document.createElement("canvas");
  stamp.width = stamp.height = 48;
  const g = stamp.getContext("2d");
  g?.arc(24, 24, 23, 0, 6.2832);
  g?.fill();
  return stamp;
}

/**
 * A photo comes up out of printing dots: the card is bare paper, dots of the photo grow on it until they touch, the
 * dark parts first, as in a newspaper. It lies over the photo and only lets it through, so nothing here is drawn twice
 * and the photo itself is never repainted. `go` starts it, after `wait` ms and once the photo is there.
 */
export function DotVeil({ go, wait, ms }: { go: boolean; wait: number; ms: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [gone, setGone] = useState(false);

  // Bare paper until then.
  useEffect(() => {
    const c = canvas.current;
    const card = c?.parentElement;
    const g = c?.getContext("2d");
    if (!c || !card || !g || gone) return;
    const k = Math.min(devicePixelRatio || 1, SHARP);
    c.width = Math.round(card.clientWidth * k);
    c.height = Math.round(card.clientHeight * k);
    g.fillStyle = getComputedStyle(card).backgroundColor;
    g.fillRect(0, 0, c.width, c.height);
  }, [gone]);

  useEffect(() => {
    const c = canvas.current;
    const card = c?.parentElement;
    const g = c?.getContext("2d");
    if (!go || gone || !c || !card || !g) return;
    let raf = 0;
    let off = false;
    const run = async () => {
      const img = card.querySelector("img");
      const w = card.clientWidth;
      const h = card.clientHeight;
      if (!img || !w) return setGone(true);
      let dots = await dotsOf(img, w, h);
      if (off) return;
      const dot = dotStamp();
      const k = c.width / w;
      let from = 0;
      // Dots only grow, so each is stamped over itself, a little larger every frame, and left alone once it is full.
      g.setTransform(k, 0, 0, k, 0, 0);
      g.globalCompositeOperation = "destination-out";
      const draw = (now: number) => {
        from ||= now + wait;
        const t = (now - from) / ms;
        if (t >= 1) return setGone(true);
        raf = requestAnimationFrame(draw);
        if (t <= 0) return;
        let full = false;
        for (const d of dots) {
          const p = Math.min(1, (t - d.from) / (1 - WHERE - LIGHT));
          if (p <= 0) continue;
          full ||= p === 1;
          const r = PITCH * FULL * (1 - (1 - p) ** 2);
          g.drawImage(dot, d.x - r, d.y - r, 2 * r, 2 * r);
        }
        if (full) dots = dots.filter((d) => t - d.from < 1 - WHERE - LIGHT);
      };
      raf = requestAnimationFrame(draw);
    };
    const img = card.querySelector("img");
    const seen = () => (img?.decode ? img.decode().then(run, run) : run());
    if (!img || (img.complete && img.naturalWidth)) seen();
    else {
      img.addEventListener("load", seen, { once: true });
      img.addEventListener("error", () => setGone(true), { once: true });
    }
    return () => {
      off = true;
      cancelAnimationFrame(raf);
    };
  }, [go, gone, wait, ms]);

  return gone ? null : <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
}

/** The screen of dots over a card, each with the moment it starts: from the foot upwards, the dark parts before the light. */
async function dotsOf(img: HTMLImageElement, w: number, h: number): Promise<Dot[]> {
  const cols = Math.ceil(w / PITCH) + 1;
  const rows = Math.ceil(h / (PITCH / 2)) + 1;
  // The photo as small as the screen of dots: a pixel says how light it is under a dot.
  const small = document.createElement("canvas");
  small.width = cols;
  small.height = rows;
  const s = small.getContext("2d", { willReadFrequently: true });
  let px: Uint8ClampedArray | null = null;
  try {
    // From its file, which the browser has: that is opened and made small beside the page's own work. The picture on
    // the page itself would be opened in the middle of it, 100 ms a card on a slow phone.
    const file = await fetch(img.currentSrc || img.src, { cache: "force-cache" });
    const tiny = await createImageBitmap(await file.blob(), { resizeWidth: cols, resizeHeight: rows, resizeQuality: "low" });
    s?.drawImage(tiny, 0, 0);
    tiny.close();
    px = s?.getImageData(0, 0, cols, rows).data ?? null;
  } catch {
    // Not readable: every dot counts as mid-grey.
  }
  const dots: Dot[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c + (r % 2) / 2) * PITCH;
      const y = r * (PITCH / 2);
      const at = (r * cols + c) * 4;
      const light = px ? (0.3 * px[at] + 0.59 * px[at + 1] + 0.11 * px[at + 2]) / 255 : 0.5;
      const where = Math.min(1, Math.max(0, 1 - y / h) * 0.75 + (x / w) * 0.25);
      dots.push({ x, y, from: where * WHERE + light * LIGHT });
    }
  }
  return dots;
}
