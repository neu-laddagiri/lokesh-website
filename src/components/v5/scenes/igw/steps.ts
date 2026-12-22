/** The IG Wrapped story's steps, by index. */
export const STEP = {
  export: 0,
  box: 1,
  read: 2,
  stays: 3,
  optin: 4,
  present: 5,
} as const;

export const STEP_COUNT = 6;

/** The export pours out of the phone across this window; a counter on the model reads it too. */
export const POUR = { from: STEP.export + 0.12, to: STEP.export + 0.78 } as const;

/** How many of n tiles have landed at story time t (tile i lands at its own moment in the window). */
export const landAt = (i: number, n: number) => POUR.from + ((POUR.to - POUR.from - 0.12) * i) / n;
export function landed(t: number, n: number) {
  if (t <= POUR.from) return 0;
  let lo = 0;
  let hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (landAt(mid, n) + 0.12 <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
