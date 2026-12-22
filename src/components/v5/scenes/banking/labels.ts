import { BANKING, fmt } from "@/lib/v5/banking";
import { STEP } from "./steps";

/**
 * Words on the model, as HTML laid over the canvas (crisp at any size, and real text). The scene places each one every
 * frame at its anchor; a label shows while the story is in [from, until). Every figure is from src/lib/v5/banking.ts.
 */
export type ArchiveLabel = {
  id: string;
  text: string;
  /** What a tall stage shows instead, where the label's neighbours sit close beside it ("\n" breaks a line). */
  short?: string;
  /** When a wide stage starts showing it, if later than `from`. */
  wideFrom?: number;
  kind: "bank" | "pct" | "count" | "note" | "flag" | "part" | "sum";
  from: number;
  until: number;
};

const F = STEP.products;
const pct = (v: number) => `${v.toFixed(1)}%`;
const P = BANKING.products;

export const LABELS: readonly ArchiveLabel[] = [
  // The drawers' names, beside them once they are out (a wide stage reads the printed labels on the closed cabinet),
  // until the close looks, where the printed labels read on their own. A label fades out over the 0.12 before
  // `until`, so one that belongs to a step runs to 0.12 past its end.
  ...BANKING.bankList.map((b, i) => ({
    id: `bank-${i}`,
    text: b.name,
    kind: "bank" as const,
    from: 0,
    wideFrom: STEP.pull + 0.12,
    until: STEP.wells + 0.12,
  })),
  // The pull's running count (the scene writes it).
  { id: "count", text: `0 of ${fmt(BANKING.total)} complaints`, kind: "count", from: STEP.pull + 0.03, until: STEP.checking + 0.12 },
  // Checking or savings, each bank's share of its own complaints.
  ...BANKING.bankList.map((b, i) => ({
    id: `pct-${i}`,
    text: pct(b.checking),
    kind: "pct" as const,
    from: STEP.checking + 0.6,
    until: STEP.wells + 0.12,
  })),
  { id: "wf", text: `Checking or savings: ${pct(BANKING.bankList[0].checking)}`, kind: "note", from: STEP.wells + 0.34, until: STEP.td + 0.12 },
  { id: "td-checking", text: `Checking or savings ${pct(BANKING.td.checking)}`, short: pct(BANKING.td.checking), kind: "note", from: STEP.td + 0.6, until: F + 0.12 },
  { id: "td-card", text: `Credit cards ${pct(BANKING.td.card)}`, short: pct(BANKING.td.card), kind: "note", from: STEP.td + 0.6, until: F + 0.12 },
  { id: "td-reports", text: `Credit reporting ${pct(BANKING.td.reports)}`, short: pct(BANKING.td.reports), kind: "note", from: STEP.td + 0.6, until: F + 0.12 },
  {
    id: "penalty",
    text: `${BANKING.td.penalty} penalty, ${BANKING.td.date}`,
    short: `${BANKING.td.penalty} penalty\n${BANKING.td.date}`,
    kind: "flag",
    from: STEP.td + 0.68,
    until: F + 0.12,
  },
  // The file sorted by product.
  { id: "prod-0", text: `Checking or savings ${fmt(P.checking.count)}`, kind: "part", from: F + 0.66, until: F + 2 },
  { id: "prod-1", text: `Credit card ${fmt(P.card.count)}`, kind: "part", from: F + 0.7, until: F + 2 },
  { id: "prod-2", text: `Credit reporting ${fmt(P.reports.count)}`, kind: "part", from: F + 0.74, until: F + 2 },
  { id: "prod-3", text: "Every other product", kind: "part", from: F + 0.78, until: F + 2 },
  { id: "sum", text: `Three products: over 82% of ${fmt(BANKING.total)}`, kind: "sum", from: F + 0.82, until: F + 2 },
];
