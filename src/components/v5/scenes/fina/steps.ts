import { START, display, press, type Calc, type Display, type KeyId } from "./calculator";

/** The FINA 2201 story's steps, by index: the scene schedules its key presses against these. */
export const STEP = {
  instrument: 0,
  tvm: 1,
  dcf: 2,
  bond: 3,
  stock: 4,
  budget: 5,
  capm: 6,
  concepts: 7,
} as const;

export const STEP_COUNT = 8;

/**
 * A key sequence as the copy shows it: chips of what is pressed. A number chip is its digits pressed one by one; a
 * 2nd-function chip ("CLR TVM") is the key under that label, pressed after 2ND.
 */
export type Chip = { text: string; keys: readonly KeyId[]; kind: "num" | "key" | "second" };

const num = (typed: string): Chip => ({
  text: typed,
  kind: "num",
  keys: [...typed].map((c) => (c === "." ? "dot" : (c as KeyId))),
});
const key = (text: string, id: KeyId): Chip => ({ text, kind: "key", keys: [id] });
const second = (text: string, id: KeyId): Chip => ({ text, kind: "second", keys: [id] });
const SECOND = key("2ND", "2nd");

/**
 * Each step's keys. Every example is a textbook-style illustration of a concept the course lists, worked on the
 * calculator the course names; none is a result from the coursework. The results are what this calculator computes
 * (checked against RESULTS below).
 */
export const SEQUENCES: readonly (readonly Chip[])[] = [
  // The instrument: switch it on.
  [key("ON|OFF", "onoff")],
  // Time value of money: 1,000 in ten years, at 6% a year, is worth PV today.
  [SECOND, second("CLR TVM", "fv"), num("10"), key("N", "n"), num("6"), key("I/Y", "iy"), num("0"), key("PMT", "pmt"), num("1000"), key("FV", "fv"), key("CPT", "cpt"), key("PV", "pv")],
  // Discounted cash flow: 300, 400 and 500 over three years, discounted at 8%.
  [
    key("CF", "cf"),
    key("↓", "down"),
    num("300"),
    key("ENTER", "enter"),
    key("↓", "down"),
    key("↓", "down"),
    num("400"),
    key("ENTER", "enter"),
    key("↓", "down"),
    key("↓", "down"),
    num("500"),
    key("ENTER", "enter"),
    key("NPV", "npv"),
    num("8"),
    key("ENTER", "enter"),
    key("↓", "down"),
    key("CPT", "cpt"),
  ],
  // Bond valuation: N = 10 and FV = 1,000 stay in the TVM keys; a 5% yield and a 40 coupon (2ND QUIT leaves the
  // cash flow worksheet first).
  [SECOND, second("QUIT", "cpt"), num("5"), key("I/Y", "iy"), num("40"), key("PMT", "pmt"), key("CPT", "cpt"), key("PV", "pv")],
  // Stock valuation: a 2.10 dividend growing 4% a year, at a 9% required return.
  [num("2.1"), key("÷", "div"), key("(", "lpar"), num(".09"), key("−", "sub"), num(".04"), key(")", "rpar"), key("=", "eq")],
  // Capital budgeting: the same flows behind a cost of 1,000 today; NPV at 8%, then IRR.
  [key("CF", "cf"), num("1000"), key("+|−", "neg"), key("ENTER", "enter"), key("NPV", "npv"), key("↓", "down"), key("CPT", "cpt"), key("IRR", "irr"), key("CPT", "cpt")],
  // CAPM: 3% risk-free, 8% market, beta 1.2 (2ND QUIT leaves the cash flow worksheet first).
  [SECOND, second("QUIT", "cpt"), key("(", "lpar"), num("8"), key("−", "sub"), num("3"), key(")", "rpar"), key("×", "mul"), num("1.2"), key("+", "add"), num("3"), key("=", "eq")],
  // The concepts: nothing pressed; the calculator is the reader's.
  [],
];

/** What the display reads at the end of each step: the copy states these, so a change to a sequence must match. */
export const RESULTS: readonly string[] = ["0.00", "PV=-558.39*", "NPV=1,017.63*", "PV=-922.78*", "42.00", "IRR=8.90*", "9.00", "9.00"];

/** One press in story time. */
export type Press = { step: number; chip: number; key: KeyId; at: number };

/** Where in a step the keys are pressed: after the camera arrives, done with room to read the answer. */
const FROM = 0.16;
const TO = 0.72;

/** Digits go quicker than the keys that do something. */
const weight = (k: KeyId) => (/^[0-9]$/.test(k) || k === "dot" ? 0.55 : 1);

export const PRESSES: readonly Press[] = SEQUENCES.flatMap((seq, step) => {
  const keys = seq.flatMap((chip, ci) => chip.keys.map((k, j) => ({ k, ci, first: j === 0 })));
  // A 2nd function is two presses: 2ND, then its key.
  const total = keys.reduce((sum, p) => sum + weight(p.k), 0);
  let acc = 0;
  return keys.map((p) => {
    const w = weight(p.k);
    const at = step + FROM + ((acc + w * 0.5) / Math.max(total, 1)) * (TO - FROM);
    acc += w;
    return { step, chip: p.ci, key: p.k, at };
  });
});

/** The state after each press, from a calculator in its box (off): states[k] follows PRESSES[k]. */
export const STATES: readonly Calc[] = (() => {
  const out: Calc[] = [];
  let s = START;
  for (const p of PRESSES) {
    s = press(s, p.key);
    out.push(s);
  }
  return out;
})();

/** How many presses are done at story time t. */
export function pressesAt(t: number) {
  let lo = 0;
  let hi = PRESSES.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (PRESSES[mid].at <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** The scripted calculator at story time t. */
export const stateAt = (t: number): Calc => {
  const k = pressesAt(t);
  return k === 0 ? START : STATES[k - 1];
};

/** A display as one string (for the checks below and tests): "PV=-558.39*". */
export function readout(d: Display) {
  if (!d.on) return "";
  if (d.word) return d.word;
  return `${d.label}${d.eq ? "=" : d.label ? " " : ""}${d.neg ? "-" : ""}${d.value}${d.star ? "*" : ""}`;
}

if (SEQUENCES.length !== STEP_COUNT || RESULTS.length !== STEP_COUNT) throw new Error("FINA story: steps disagree");
for (let s = 0; s < STEP_COUNT; s++) {
  const got = readout(display(stateAt(s + 0.999)));
  if (got !== RESULTS[s]) throw new Error(`FINA story: step ${s} ends on ${got}, the copy says ${RESULTS[s]}`);
}
