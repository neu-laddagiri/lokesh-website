import { academicSemesters } from "@/lib/coursework-archive";
import { COVERS, type Cover } from "./covers";

/*
 * This site as a model, in centimetres on the desk (Y up, the far side is -Z): the resume whose one link it is, and
 * every published document as a printout, filed in a pile per term. A printout is letter paper, portrait or landscape
 * as the document is, a tenth of a millimetre per page. No three.js here.
 */

export const LETTER = { w: 21.6, d: 27.9 } as const;
export const PAGE_T = 0.01;

export const RESUME = { x: -40, z: -18 } as const;

export type Term = { id: string; label: string; x: number; z: number };

/** The terms that published something, in order, each with a pile. */
export const TERMS: readonly Term[] = (() => {
  // Two rows of three letter-size footprints: the resume, then the terms in order.
  const spots = [
    [0, -18],
    [40, -18],
    [-40, 22],
    [0, 22],
    [40, 22],
  ] as const;
  const withDocs = academicSemesters.filter((s) => s.courses.some((c) => COVERS.some((d) => d.course === c.code)));
  return withDocs.map((s, k) => ({ id: s.id, label: s.label, x: spots[k]?.[0] ?? 0, z: spots[k]?.[1] ?? 0 }));
})();

const termOf = (course: string) =>
  TERMS.findIndex((t) => academicSemesters.find((s) => s.id === t.id)?.courses.some((c) => c.code === course));

export type Printout = Cover & {
  i: number;
  term: number;
  w: number;
  d: number;
  t: number;
  /** Resting place on its pile: centre, height of its underside, and a small turn. */
  x: number;
  y: number;
  z: number;
  ry: number;
};

/** Every document, in the archive's order, stacked on its term's pile a little askew. */
export const PRINTOUTS: readonly Printout[] = (() => {
  let s = 29;
  const r = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296 - 0.5;
  };
  const height = TERMS.map(() => 0);
  const placed = TERMS.map(() => 0);
  return COVERS.map((c, i) => {
    const term = Math.max(0, termOf(c.course));
    const w = c.landscape ? LETTER.d : LETTER.w;
    const d = c.landscape ? LETTER.w : LETTER.d;
    const t = Math.max(0.02, c.pages * PAGE_T);
    const y = height[term];
    height[term] += t;
    // Each lands a little forward and right of the one before, so the ones under it show as slivers.
    const n = placed[term]++;
    const x = TERMS[term].x - 3 + n * 0.5 + r() * 0.8;
    const z = TERMS[term].z - 3.5 + n * 0.62 + r() * 0.8;
    return { ...c, i, term, w, d, t, x, y, z, ry: r() * 0.1 };
  });
})();

export const pileHeight = (term: number) => PRINTOUTS.filter((p) => p.term === term).reduce((h, p) => h + p.t, 0);
export const countFor = (term: number) => PRINTOUTS.filter((p) => p.term === term).length;

/** A term's index card lies to the left of its pile. */
export const CARD = { w: 12.7, d: 7.6, t: 0.03 } as const;
export const cardSpot = (term: number) => ({ x: TERMS[term].x - 20, z: TERMS[term].z });

/** The source of truth: one card between the rows, that every count is read from. */
export const SOURCE = { x: 0, z: 2 } as const;
