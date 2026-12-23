"use client";

import dynamic from "next/dynamic";

/**
 * A course page's view of its class project's model, finished and still (the whole story is on the project page).
 * Each is its own chunk, loaded only by its course page. Each scene's story file exports its `<Name>Final`.
 */
const FINALS = {
  intb1203: dynamic(() => import("./costco/costco-story").then((m) => m.CostcoFinal)),
  mgsc2301: dynamic(() => import("./sec/sec-story").then((m) => m.SecFinal)),
  ds2500: dynamic(() => import("./banking/banking-story").then((m) => m.BankingFinal)),
  mg4057: dynamic(() => import("./shms/shms-story").then((m) => m.ShmsFinal)),
  ds3000: dynamic(() => import("./referee/referee-story").then((m) => m.RefereeFinal)),
  honr1102: dynamic(() => import("./honors/honors-story").then((m) => m.HonorsFinal)),
  acct1201: dynamic(() => import("./teslaford/teslaford-story").then((m) => m.TeslafordFinal)),
  econ1115: dynamic(() => import("./malaysia/malaysia-story").then((m) => m.MalaysiaFinal)),
  math1231: dynamic(() => import("./tshirt/tshirt-story").then((m) => m.TshirtFinal)),
  mktg2201: dynamic(() => import("./spotifymatch/spotifymatch-story").then((m) => m.SpotifymatchFinal)),
  cs3200: dynamic(() => import("./rates/rates-story").then((m) => m.RatesFinal)),
  engw1111: dynamic(() => import("./engw/engw-story").then((m) => m.EngwFinal)),
  gbst1012: dynamic(() => import("./seoulnyc/seoulnyc-story").then((m) => m.SeoulnycFinal)),
  ds3500: dynamic(() => import("./vibecheck/vibecheck-story").then((m) => m.VibecheckFinal)),
} as const;

export function CourseProjectModel({ slug }: { slug: string }) {
  const Final = FINALS[slug as keyof typeof FINALS];
  return Final ? <Final /> : null;
}
