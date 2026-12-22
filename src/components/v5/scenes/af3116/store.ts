import { EX } from "@/lib/v5/af3116";
import { STEP_COUNT } from "./steps";

/** The step a story time belongs to (the very end of the story is still the last step). */
export const stepOf = (t: number) => Math.min(STEP_COUNT - 1, Math.floor(t));

export type UnitsStore = ReturnType<typeof createUnitsStore>;

/**
 * The reader's slider: null until they move it; then their units sold, which hold until the story moves to another
 * step. `tilt` and `spin` are the beam's own angle and speed while the reader drives it (a spring, in real time).
 */
export function createUnitsStore() {
  const s = { units: null as number | null, step: -1, tilt: 0, spin: 0, live: false };
  return {
    state: s,
    /** The reader's units at story time t, or null while the story holds the slider. */
    units(t: number): number | null {
      if (s.units !== null && stepOf(t) !== s.step) {
        s.units = null;
        s.live = false;
      }
      return s.units;
    },
    set(units: number, t: number) {
      s.units = Math.max(0, Math.min(EX.maxUnits, Math.round(units)));
      s.step = stepOf(t);
    },
  };
}
