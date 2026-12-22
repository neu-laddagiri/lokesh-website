/** The NFL story's steps, by index. */
export const STEP = { question: 0, merge: 1, midway: 2, build: 3 } as const;
export const STEP_COUNT = 4;

/** The pages fly across this window; the running count on the model reads it too. */
export const FLY = { from: STEP.merge + 0.08, to: STEP.merge + 0.8, each: 0.06 } as const;
export const flyAt = (i: number, n: number) => FLY.from + ((FLY.to - FLY.from - FLY.each) * i) / n;
export function stacked(t: number, n: number) {
  const k = (t - FLY.from - FLY.each) / (FLY.to - FLY.from - FLY.each);
  return Math.max(0, Math.min(n, Math.floor(k * n)));
}
