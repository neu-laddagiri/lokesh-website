/**
 * The largest font size, stepping down from `start` by `step` px (with an 8 px
 * floor), at which `text` fits in `maxW`. A plain loop that shrinks a step at a
 * time and measures each time gives the same answer, but sets and parses the
 * font once per step (dozens of times for a long word at a big size). Text
 * width grows almost linearly with size, so this starts near the answer and
 * settles on the same steps in three or four measurements. `setSize` must set
 * `g.font` for a size; on return the font is set to the answer.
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
  while (px + step < start && width(px + step) <= maxW) px += step;
  while (px > floor && width(px) > maxW) px -= step;
  setSize(px);
  return px;
}
