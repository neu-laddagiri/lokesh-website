"use client";

import { FinalStage } from "@/components/v5/story/final-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { COSTCO_CHILE as C, money } from "@/lib/v5/costco-chile";
import { CostcoStage } from "./costco-stage";
import { STEP_COUNT } from "./steps";
import "./costco.css";

const cost = (id: (typeof C.costs)[number]["id"]) => {
  const c = C.costs.find((x) => x.id === id)!;
  return <span className="sty-num">{money(c.low, c.high)}</span>;
};
const n = (v: number) => v.toLocaleString("en-US");

/** Copy for each step. Every figure is from the team's paper (see src/lib/v5/costco-chile.ts). */
const STEPS: readonly StoryStep[] = [
  {
    id: "brief",
    label: "The brief",
    title: "How would Costco enter Chile?",
    body: (
      <>
        <p>
          The assignment: pick a publicly traded U.S. firm with no presence in the host country, and write a plan for
          foreign direct investment. Our team of seven chose Costco and Chile.
        </p>
        <p className="sty-note">
          This is the plan as a model. The map is real; every figure is the plan’s estimate. Land heights: Mapzen, from
          U.S. Geological Survey and NOAA data. Road data: OpenStreetMap contributors.
        </p>
      </>
    ),
  },
  {
    id: "where",
    label: "Where",
    // Before the camera dives into the pin.
    rest: 0.7,
    title: "Western Santiago, on the road to the port",
    body: (
      <>
        <p>
          One warehouse in western Greater Santiago, as a wholly owned greenfield subsidiary, and a leased{" "}
          <span className="sty-num">{n(C.site.crossDockM2)} m²</span> cross-dock near Ruta 68, the corridor from Santiago to the
          port of Valparaíso.
        </p>
        <p className="sty-note">The pins are schematic: the plan names an area, not a parcel.</p>
      </>
    ),
  },
  {
    id: "land",
    label: "Land",
    title: `2027: ${C.site.hectares} hectares`,
    body: (
      <p>
        Room for a <span className="sty-num">{n(C.site.warehouseM2)} m²</span> warehouse and about{" "}
        <span className="sty-num">{C.site.parking}</span> parking spaces at ground level, priced between Maipú industrial land
        and the metro average: {cost("land")}.
      </p>
    ),
  },
  {
    id: "building",
    label: "Building",
    title: "2028 to 2029: the warehouse",
    body: (
      <p>
        {/* An entity in a text run right after a closing tag loses the run's leading space, so the space is explicit. */}
        <span className="sty-num">{n(C.site.warehouseM2)} m²</span>{" "}
        {"at Santiago’s average construction cost of $1,899 per m², plus 3% for 2026: "}
        {cost("building")}.
      </p>
    ),
  },
  {
    id: "site",
    label: "Parking",
    title: `About ${C.site.parking} parking spaces`,
    body: <p>Parking, utilities and landscaping: {cost("site")}.</p>,
  },
  {
    id: "inside",
    label: "Inside",
    // Before the roof comes back.
    rest: 0.84,
    title: "Racking, refrigeration, kitchens, checkouts",
    body: (
      <p>
        {cost("equipment")}, scaled down from the roughly $14M in equipment and fixtures Costco carries per warehouse.
      </p>
    ),
  },
  {
    id: "chile",
    label: "For Chile",
    title: "Made for Chile",
    body: (
      <p>
        Chilean Spanish signage and labels, click-and-collect lockers, a Chilean food court, payment in cuotas, accessibility
        upgrades and supplier onboarding: {cost("chile")}.
      </p>
    ),
  },
  {
    id: "green",
    label: "Solar",
    title: `About ${C.site.solarMW} MW on the roof`,
    body: <p>Rooftop solar, greywater and rainwater systems, and EV chargers: {cost("green")}.</p>,
  },
  {
    id: "people",
    label: "People",
    title: `About ${C.site.staff} staff`,
    body: (
      <p>
        Hiring and training them, with three months of payroll before opening, plus design, permits, legal and the launch
        campaign: {cost("preopen")}.
      </p>
    ),
  },
  {
    id: "stock",
    label: "Stock",
    // Before the roof comes back.
    rest: 0.87,
    title: "Opening stock",
    body: (
      <p>
        About $15-20M of goods, mostly financed by suppliers, since Costco often sells goods before it has to pay for them.
        Net working capital: {cost("nwc")}.
      </p>
    ),
  },
  {
    id: "open",
    label: "Open",
    title: "Late 2029: open",
    body: (
      <p>
        One-time investment in the plan: <span className="sty-num">{money(C.oneTime.low, C.oneTime.high)}</span>.
      </p>
    ),
  },
  {
    id: "reserve",
    label: "Reserve",
    title: "A reserve for early losses",
    body: (
      <p>
        {C.reserve.basis}, so the plan sets aside <span className="sty-num">{money(C.reserve.low, C.reserve.high)}</span>. Total
        capital at risk: <span className="sty-num">{money(C.atRisk.low, C.atRisk.high)}</span>.
      </p>
    ),
  },
  {
    id: "scale",
    label: "Scale",
    // Before the iris closes on the way back to the region.
    rest: 0.85,
    title: "Under 1% of a year’s cash flow",
    body: (
      <p>
        That is less than 1% of the ${C.cashFlowB}B in operating cash flow Costco generated in FY2026, so Costco could fund
        the entry internally, without an equity partner.
      </p>
    ),
  },
  {
    id: "next",
    label: "Next",
    title: "2030 and after",
    body: (
      <p>
        Two years of evaluation: profitability, membership growth and renewal rates. If the warehouse does well, expand into
        the Valparaíso region and more of Greater Santiago from 2032.
      </p>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("Costco story: steps and STEP_COUNT disagree");

export function CostcoStory() {
  return (
    <ScrollStory
      id="costco-model"
      label="The Costco plan as a model"
      steps={STEPS}
      stage={(clock, active) => <CostcoStage clock={clock} active={active} />}
    />
  );
}

/** The model at its last step, standing still: for the course page, which links here for the whole story. */
export function CostcoFinal() {
  return (
    <FinalStage steps={STEP_COUNT} label="The Costco plan as a model, finished">
      {(clock, active) => <CostcoStage clock={clock} active={active} />}
    </FinalStage>
  );
}
