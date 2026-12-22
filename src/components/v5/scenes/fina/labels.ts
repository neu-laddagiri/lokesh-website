/**
 * Words on the model: when the story presses one of these keys, a short note on what it does shows above it (the
 * BA II PLUS Guidebook's meanings, in plain words). Keyed by the chip's text in steps.ts; digits and arithmetic need
 * none.
 */
export const CALLOUTS: Readonly<Record<string, string>> = {
  "2ND": "Use the label above the next key",
  "CLR TVM": "Clears the five TVM keys",
  QUIT: "Leaves the worksheet",
  N: "Number of periods",
  "I/Y": "Interest rate per year",
  PV: "Present value",
  PMT: "Payment each period",
  FV: "Future value",
  CPT: "Compute",
  CF: "Cash flow worksheet",
  "↓": "Next entry",
  ENTER: "Store the number",
  NPV: "Net present value at rate I",
  IRR: "Internal rate of return",
  "+|−": "Change the sign",
};
