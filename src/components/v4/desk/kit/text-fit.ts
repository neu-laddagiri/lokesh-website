/**
 * The largest font size, stepping down from `start` by `step` px (with an 8 px
 * floor), at which `text` fits in `maxW`. A plain loop that shrinks a step at a
 * time and measures each time gives the same answer, but sets and parses the
 * font once per step (dozens of times for a long word at a big size). Text
 * width grows almost linearly with size, so this starts near the answer and
 * settles on it in two or three measurements. `setSize` must set `g.font` for a
 * size; on return the font is set to the answer.
 */
export function fitText(
  g: CanvasRenderingContext2D,
  text: string,
  setSize: (px: number) => void,
  start: number,
  maxW: number,
  step = 2,
): number {
  const width = (px: number) => {
    setSize(px);
    return g.measureText(text).width;
  };
  const w0 = width(start);
  if (w0 <= maxW || start <= 8) return start;
  // The smallest size the plain loop can reach: the last step at or below 8.
  const floor = start - step * Math.ceil((start - 8) / step);
  let px = Math.max(floor, start - step * Math.ceil((start - (start * maxW) / w0) / step));
  // One step up only when it might fit after all: a new size is a new font to the browser, a millisecond on a phone.
  while (px + step < start && (w0 * (px + step)) / start <= maxW * 1.01 && width(px + step) <= maxW) px += step;
  while (width(px) > maxW && px > floor) px -= step;
  return px;
}

/**
 * Lines of `text` at the largest size, stepping down from `start` a px at a time, that takes at most `maxLines` lines
 * of `maxW` (or at `min`, however many it takes there). The words are measured once, at `start`, and the lines at
 * every other size counted from that; the font is set again only for the answer. `setSize` must set `g.font`.
 */
export function fitLines(g: CanvasRenderingContext2D, text: string, setSize: (px: number) => void, start: number, min: number, maxW: number, maxLines: number) {
  setSize(start);
  const words = text.split(" ");
  const wide = words.map((w) => g.measureText(w).width);
  const space = g.measureText(" ").width;
  const count = (px: number) => {
    const room = (maxW * start) / px;
    let n = 1;
    let x = 0;
    for (const w of wide) {
      const next = x > 0 ? x + space + w : w;
      if (next > room && x > 0) {
        n++;
        x = w;
      } else x = next;
    }
    return n;
  };
  const wrap = (px: number) => {
    setSize(px);
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (line && g.measureText(test).width > maxW) {
        lines.push(line);
        line = word;
      } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  };
  let px = start;
  while (px - 1 >= min && count(px) > maxLines) px -= 1;
  let lines = wrap(px);
  while (lines.length > maxLines && px > min) {
    px = Math.max(min, px - 1);
    lines = wrap(px);
  }
  return { lines, px };
}
