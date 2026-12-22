import type { ModelLabel } from "@/components/v5/story/model-stage";
import { TABLES, TSHIRT, money, price } from "@/lib/v5/tshirt";
import { STEP, STEP_COUNT, W } from "./steps";

/*
 * Words on the model (HTML over the canvas). A step's words stay until just after the next step begins, so its
 * finished state (what reduced motion shows) carries them; the two peaks and the price stay to the end. The scene
 * rewrites the running ones: the answers as they land, who would still buy at the cursor's price, and the peaks, which
 * drop their dollar figures when the camera pulls back to the whole model (see peakText).
 */
const END = STEP_COUNT + 1;

/** When the last step's camera has left the board for the whole model. */
export const PULLED_BACK = STEP.price + 0.6;

/** A peak's words: with its dollar figure up close, the price alone on the wide shot (phones wrap long labels). */
export function peakText(id: "rpeak" | "ppeak", t: number) {
  const row = id === "rpeak" ? TABLES.revenue : TABLES.profit;
  const what = id === "rpeak" ? "Revenue" : "Profit";
  const amount = id === "rpeak" ? row.revenue : row.profit;
  return t < PULLED_BACK ? `${what} peaks at ${price(row.price)}: ${money(amount)}` : `${what} peaks at ${price(row.price)}`;
}

export const LABELS: readonly ModelLabel[] = [
  { id: "shirt", text: "Northeastern Hockey T-shirt", kind: "part", from: -0.3, until: STEP.poll + 0.2 },
  { id: "answers", text: `0 of ${TSHIRT.poll} answers`, kind: "count", from: W.strips.from - 0.02, until: STEP.demand + 0.18 },
  { id: "average", text: `Average answer ${price(TSHIRT.averageAnswer)}`, kind: "pin", from: STEP.poll + 0.78, until: STEP.demand + 0.18 },
  { id: "buyers", text: `$40: 1 of ${TSHIRT.poll} would pay`, kind: "count", from: W.demandSweep.from, until: STEP.revenue + 0.14 },
  { id: "demand", text: "Fitted demand curve", kind: "part", from: W.demandSweep.to - 0.04, until: STEP.revenue + 0.16 },
  { id: "revenue", text: "Revenue = price × demand", kind: "part", from: W.revenueSweep.from + 0.04, until: STEP.profit + 0.16 },
  {
    id: "rpeak",
    text: `Revenue peaks at ${price(TABLES.revenue.price)}: ${money(TABLES.revenue.revenue)}`,
    kind: "pin",
    from: W.revenueCrimp.from,
    until: END,
  },
  { id: "cost", text: "Minus the cost", kind: "part", from: W.cost.from + 0.1, until: STEP.price + 0.16 },
  {
    id: "ppeak",
    text: `Profit peaks at ${price(TABLES.profit.price)}: ${money(TABLES.profit.profit)}`,
    kind: "pin",
    from: W.profitCrimp.from,
    until: END,
  },
  // Gone before the camera pulls back: the finished model keeps the page's three prices, and the copy keeps this one.
  {
    id: "final",
    text: `At ${price(TABLES.final.price)}: ${money(TABLES.final.profit)} profit`,
    kind: "count",
    from: W.finalMove.to,
    until: STEP.price + 0.62,
  },
  { id: "tag", text: `Recommended: ${price(TSHIRT.finalPrice)}`, kind: "count", from: W.sticker.to, until: END },
];
