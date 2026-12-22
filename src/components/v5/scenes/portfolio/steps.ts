/** The portfolio story's steps, by index. */
export const STEP = { link: 0, documents: 1, source: 2, built: 3 } as const;
export const STEP_COUNT = 4;

/** The printouts fly out of the link across this window, one after another, in the archive's order. */
export const FILE = { from: STEP.documents + 0.06, to: STEP.documents + 0.82, each: 0.12 } as const;
export const fileAt = (i: number, n: number) => FILE.from + ((FILE.to - FILE.from - FILE.each) * i) / Math.max(1, n - 1);
export const filed = (t: number, n: number) => {
  let k = 0;
  while (k < n && fileAt(k, n) + FILE.each <= t) k++;
  return k;
};
