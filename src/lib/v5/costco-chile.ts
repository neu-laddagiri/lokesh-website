/**
 * Costco into Chile (INTB 1203, Team I): the facts the v5 model and its story are built from.
 *
 * Every number comes from the team's published final paper (`/documents/intb1203-costco-chile-final-paper.pdf`):
 * the mode-of-entry section, the financial analysis, the recommendations to the board, and Figure 9, "Costco Chile:
 * Estimated Costs of Entry", which the course page credits to Lokesh. They are the plan's estimates, not outcomes:
 * every label says so, and nothing here may suggest Costco took part.
 *
 * The map is real (elevation from Terrarium tiles, Ruta 68 from OpenStreetMap). The two pins are schematic: the plan
 * names western Greater Santiago and the Ruta 68 corridor, not a parcel.
 */

export type CostLine = {
  id: "land" | "building" | "site" | "equipment" | "chile" | "green" | "preopen" | "nwc";
  label: string;
  /** Figure 9's basis, in the site's words. */
  basis: string;
  /** US$ millions. */
  low: number;
  high: number;
};

export const COSTCO_CHILE = {
  paper: "/documents/intb1203-costco-chile-final-paper.pdf",
  site: {
    hectares: 6,
    warehouseM2: 14_500,
    parking: 800,
    crossDockM2: 10_000,
    solarMW: 1,
    staff: 300,
  },
  costs: [
    {
      id: "land",
      label: "Land",
      basis: "6 ha in western Greater Santiago, priced between Maipú industrial land and the metro average",
      low: 16.9,
      high: 23.6,
    },
    {
      id: "building",
      label: "Warehouse construction",
      basis: "14,500 m² at Santiago's average of US$1,899 per m², plus 3% for 2026",
      low: 28.4,
      high: 28.4,
    },
    {
      id: "site",
      label: "Site development",
      basis: "About 800 parking spaces, utilities and landscaping",
      low: 4.3,
      high: 5.7,
    },
    {
      id: "equipment",
      label: "Equipment and fixtures",
      basis: "Racking, refrigeration, kitchens and checkouts",
      low: 11.0,
      high: 13.0,
    },
    {
      id: "chile",
      label: "Chile-specific adaptations",
      basis:
        "Accessibility, Chilean Spanish signage and labels, click-and-collect lockers, a food court redesign, supplier onboarding and local payments",
      low: 2.0,
      high: 4.0,
    },
    {
      id: "green",
      label: "Sustainability features",
      basis: "About 1 MW of rooftop solar, greywater and rainwater systems, and EV chargers",
      low: 1.5,
      high: 2.0,
    },
    {
      id: "preopen",
      label: "Pre-opening costs",
      basis: "Hiring and training about 300 staff, design, permits and legal, and the launch campaign",
      low: 4.3,
      high: 5.6,
    },
    {
      id: "nwc",
      label: "Net working capital",
      basis: "Opening stock of US$15-20M, mostly financed by suppliers",
      low: 3.0,
      high: 5.0,
    },
  ] satisfies readonly CostLine[],
  oneTime: { low: 71.4, high: 87.3 },
  reserve: {
    low: 15.0,
    high: 20.0,
    basis: "Costco New Zealand lost about NZD 34M (USD 20M) before its first annual profit",
  },
  atRisk: { low: 86.4, high: 107.3 },
  /** Costco's operating cash flow in FY2026, US$ billions. */
  cashFlowB: 15.8,
  timeline: [
    { years: "2027", text: "Land, approvals and local partnerships" },
    { years: "2028 to 2029", text: "Warehouse and cross-dock construction; hiring, sourcing and local payments" },
    { years: "Late 2029", text: "The warehouse opens" },
    { years: "2030 to 2031", text: "Evaluate profitability, membership growth and renewal rates" },
    {
      years: "From 2032",
      text: "If it does well, expand into the Valparaíso region and more of Greater Santiago",
    },
  ],
} as const;

/** "$16.9-23.6M", or "$28.4M" when the plan gives one figure. */
export function money(low: number, high: number): string {
  const f = (v: number) => v.toFixed(1);
  return low === high ? `$${f(low)}M` : `$${f(low)}-${f(high)}M`;
}
