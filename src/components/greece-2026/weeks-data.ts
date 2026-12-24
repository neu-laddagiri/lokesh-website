/** The five weeks' calendar: what is printed on it, taped over it and stuck to it. Days count from Saturday, May 16. */

export const WEEKDAYS = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;

/** May has 31 days, so day 16 is June 1. */
export const dayNumber = (day: number) => (day < 16 ? day + 16 : day - 15);
export const monthOf = (day: number) => (day === 0 ? "May" : day === 16 ? "June" : null);

const CLASS = "Class, 15:30";

/** The school's side: orientation, class days and exams, from the orientation slides and the instructors' notices. */
export const PRINTED: Readonly<Record<number, string>> = {
  2: "Move-in",
  3: "Orientation",
  4: "First day of classes",
  5: CLASS,
  6: CLASS,
  9: CLASS,
  10: CLASS,
  11: CLASS,
  12: CLASS,
  13: "Gantt chart lab, 15:30",
  16: "Holiday, no classes",
  17: "Accounting midterm, 14:00",
  18: CLASS,
  19: "Project Management midterm, 8:00",
  23: CLASS,
  24: CLASS,
  25: "Cybersecurity talk, 17:00",
  26: CLASS,
  27: CLASS,
  30: CLASS,
  31: "Last day of classes",
  32: "Accounting final",
};

/** Days the school was in session: printed as words on a wide screen, as a mark on a narrow one. */
export const isClassDay = (day: number) => day >= 4 && day !== 16 && day in PRINTED;

export type TapeKind = "flight" | "school" | "athens" | "santorini" | "crete" | "rome";

/** A strip of tape. `start` and `end` name a flight and which of its times to print. Columns count from 1. */
type Piece = {
  week: number;
  col: number;
  span: number;
  kind: TapeKind;
  label: string;
  short: string;
  start?: string;
  end?: string;
  /** The side it runs on from, past the week's edge. */
  open?: "left" | "right";
};

export const PIECES: readonly Piece[] = [
  { week: 0, col: 1, span: 2, kind: "flight", label: "Boston to Athens", short: "To Athens", start: "ei-132-out:departure", end: "ei-440-out:arrival" },
  { week: 0, col: 5, span: 3, kind: "school", label: "Classes start at Deree", short: "Classes start", open: "right" },
  { week: 1, col: 1, span: 1, kind: "athens", label: "A night in Athens", short: "Athens" },
  { week: 2, col: 1, span: 3, kind: "santorini", label: "Santorini", short: "Santorini", start: "fr-1232-santorini-out:departure", end: "fr-6923-santorini-return:arrival" },
  { week: 2, col: 7, span: 1, kind: "crete", label: "Crete", short: "Crete", start: "fr-318-crete-out:departure", open: "right" },
  { week: 3, col: 1, span: 2, kind: "crete", label: "Crete", short: "Crete", end: "fr-319-crete-return:arrival", open: "left" },
  { week: 4, col: 1, span: 1, kind: "rome", label: "Rome", short: "Rome", start: "fr-1199-rome-out:departure", end: "fr-1298-rome-return:arrival" },
  { week: 4, col: 4, span: 3, kind: "school", label: "Final presentations", short: "Finals" },
  { week: 4, col: 7, span: 1, kind: "flight", label: "Home", short: "Home", start: "ei-441-return:departure", end: "ei-137-return:arrival" },
];

/** The photos, each on its own day (the cameras' dates). Crops of the pictures in the gallery above. */
type Print = { day: number; src: string; caption: string; tilt: number; width: number; ratio: number; span?: number; at?: "start" };

export const PRINTS: readonly Print[] = [
  { day: 5, src: "acropolis", caption: "From Areopagus", tilt: -2.2, width: 1.2, ratio: 1.89, span: 2, at: "start" },
  { day: 7, src: "lycabettus", caption: "Lycabettus, 10:50 pm", tilt: 2.4, width: 0.94, ratio: 1.3 },
  { day: 14, src: "caldera", caption: "The caldera", tilt: -2.6, width: 0.94, ratio: 1.6 },
  { day: 15, src: "oia", caption: "Oia", tilt: 1.8, width: 0.86, ratio: 1.42 },
  { day: 20, src: "chania", caption: "Chania", tilt: 2, width: 0.94, ratio: 1.75 },
  { day: 21, src: "elafonissi", caption: "Elafonissi", tilt: 2.2, width: 0.9, ratio: 1.5 },
  { day: 22, src: "seitan", caption: "Seitan Limania", tilt: -2, width: 0.9, ratio: 1.45 },
  { day: 28, src: "colosseum", caption: "The Colosseum", tilt: -2.4, width: 0.9, ratio: 1.4 },
  { day: 33, src: "evening", caption: "Last evening", tilt: 2, width: 0.94, ratio: 1.51 },
];

/** Where each stop's text goes on a wide screen: days with nothing else on them, next to its own tape. */
const NOTES: Readonly<Record<string, { week: number; col: number; span: number; kind: TapeKind }>> = {
  arrival: { week: 0, col: 1, span: 2, kind: "flight" },
  classes: { week: 0, col: 4, span: 2, kind: "school" },
  athens: { week: 1, col: 2, span: 2, kind: "athens" },
  santorini: { week: 2, col: 3, span: 2, kind: "santorini" },
  crete: { week: 3, col: 3, span: 2, kind: "crete" },
  rome: { week: 4, col: 2, span: 2, kind: "rome" },
  finals: { week: 4, col: 4, span: 2, kind: "school" },
  return: { week: 4, col: 7, span: 1, kind: "flight" },
};

export const noteSpot = (id: string) => NOTES[id] ?? { week: 0, col: 3, span: 2, kind: "school" as const };
