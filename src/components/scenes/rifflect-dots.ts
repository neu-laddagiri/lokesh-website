import { RIFFLECT } from "@/lib/lab/findings";

/**
 * Which of the 195 dots stand for the 11 candidates and the 6 launch
 * campuses. One dot per school, in no order: a fixed shuffle (so the server
 * and the browser agree), not a ranking, a map, or any real school.
 */
function seededOrder(count: number, seed: number): number[] {
  let s = seed >>> 0;
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

const ORDER = seededOrder(RIFFLECT.schools, 2026);

export const RIFFLECT_CANDIDATES: ReadonlySet<number> = new Set(ORDER.slice(0, RIFFLECT.shortlist));
export const RIFFLECT_LAUNCH: ReadonlySet<number> = new Set(ORDER.slice(0, RIFFLECT.launch));

/** "is-launch", "is-cand", or "" for dot i. */
export function dotKind(i: number): string {
  if (RIFFLECT_LAUNCH.has(i)) return " is-launch";
  if (RIFFLECT_CANDIDATES.has(i)) return " is-cand";
  return "";
}
