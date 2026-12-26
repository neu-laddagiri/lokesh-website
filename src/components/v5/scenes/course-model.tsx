"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import { LostPart } from "./lost-part";

/** If a model's file never arrives, a line says so and the page around it stays. */
const part = (Model: ComponentType) => guarded(Model, LostPart);

/**
 * A course page's view of its class project's model, finished and still (the whole story is on the project page).
 * Each is its own chunk, loaded only by its course page. Each scene's story file exports its `<Name>Final`.
 */
const FINALS = {
  intb1203: part(dynamic(() => import("./costco/costco-story").then((m) => m.CostcoFinal))),
  mgsc2301: part(dynamic(() => import("./sec/sec-story").then((m) => m.SecFinal))),
  ds2500: part(dynamic(() => import("./banking/banking-story").then((m) => m.BankingFinal))),
  mg4057: part(dynamic(() => import("./shms/shms-story").then((m) => m.ShmsFinal))),
  ds3000: part(dynamic(() => import("./referee/referee-story").then((m) => m.RefereeFinal))),
  honr1102: part(dynamic(() => import("./honors/honors-story").then((m) => m.HonorsFinal))),
  acct1201: part(dynamic(() => import("./teslaford/teslaford-story").then((m) => m.TeslafordFinal))),
  econ1115: part(dynamic(() => import("./malaysia/malaysia-story").then((m) => m.MalaysiaFinal))),
  math1231: part(dynamic(() => import("./tshirt/tshirt-story").then((m) => m.TshirtFinal))),
  mktg2201: part(dynamic(() => import("./spotifymatch/spotifymatch-story").then((m) => m.SpotifymatchFinal))),
  cs3200: part(dynamic(() => import("./rates/rates-story").then((m) => m.RatesFinal))),
  engw1111: part(dynamic(() => import("./engw/engw-story").then((m) => m.EngwFinal))),
  gbst1012: part(dynamic(() => import("./seoulnyc/seoulnyc-story").then((m) => m.SeoulnycFinal))),
  ds3500: part(dynamic(() => import("./vibecheck/vibecheck-story").then((m) => m.VibecheckFinal))),
} as const;

export function CourseProjectModel({ slug }: { slug: string }) {
  const Final = FINALS[slug as keyof typeof FINALS];
  return Final ? <Final /> : null;
}
