"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import { StoryStill } from "@/components/v5/story/stage-still";
import { LostPart } from "./lost-part";
import "./project-model.css";

/** If a model's file never arrives, a line says so and the page around it stays. */
const part = (Model: ComponentType) => guarded(Model, LostPart);

/**
 * The model for a project's case page, if it has one. Each is its own chunk: a case page loads only its own. Its
 * text renders on the server; its 3D scene loads on approach (on a phone, after the first scroll or touch, with the
 * project's still standing in until then). Rifflect's is the v4 funnel chapter, which already models the selection
 * (195 schools, 11 candidates, 6 launch campuses, nine stability tests). A class project's story lives here, on its
 * project page; its course page links to it.
 */
const MODELS = {
  rifflect: part(
    dynamic(() =>
      import("@/components/v4/chapters/funnel/chapter-funnel").then((m) => {
        function RifflectFunnel() {
          return (
            <div className="pmodel-bleed">
              <m.ChapterFunnel head={false} />
            </div>
          );
        }
        return RifflectFunnel;
      }),
    ),
  ),
  "sec-football": part(dynamic(() => import("./sec/sec-story").then((m) => m.SecStory))),
  "costco-chile": part(dynamic(() => import("./costco/costco-story").then((m) => m.CostcoStory))),
  "banking-fraud": part(dynamic(() => import("./banking/banking-story").then((m) => m.BankingStory))),
  "shms-rollout": part(dynamic(() => import("./shms/shms-story").then((m) => m.ShmsStory))),
  cardedge: part(dynamic(() => import("./cardedge/cardedge-story").then((m) => m.CardedgeStory))),
  referee: part(dynamic(() => import("./referee/referee-story").then((m) => m.RefereeStory))),
  "ig-wrapped": part(dynamic(() => import("./igw/igw-story").then((m) => m.IgwStory))),
  "nfl-salary": part(dynamic(() => import("./nfl/nfl-story").then((m) => m.NflStory))),
  portfolio: part(dynamic(() => import("./portfolio/portfolio-story").then((m) => m.PortfolioStory))),
  "honors-storymap": part(dynamic(() => import("./honors/honors-story").then((m) => m.HonorsStory))),
  "tesla-vs-ford": part(dynamic(() => import("./teslaford/teslaford-story").then((m) => m.TeslafordStory))),
  "malaysia-poster": part(dynamic(() => import("./malaysia/malaysia-story").then((m) => m.MalaysiaStory))),
  "tshirt-campaign": part(dynamic(() => import("./tshirt/tshirt-story").then((m) => m.TshirtStory))),
  "spotify-match": part(dynamic(() => import("./spotifymatch/spotifymatch-story").then((m) => m.SpotifymatchStory))),
  "rate-shifts": part(dynamic(() => import("./rates/rates-story").then((m) => m.RatesStory))),
  "more-than-a-game": part(dynamic(() => import("./engw/engw-story").then((m) => m.EngwStory))),
  "seoul-nyc-tourism": part(dynamic(() => import("./seoulnyc/seoulnyc-story").then((m) => m.SeoulnycStory))),
  "vibe-check": part(dynamic(() => import("./vibecheck/vibecheck-story").then((m) => m.VibecheckStory))),
} as const;

export function ProjectModel({ id }: { id: string }) {
  const Model = MODELS[id as keyof typeof MODELS];
  return Model ? (
    <StoryStill id={id}>
      <Model />
    </StoryStill>
  ) : null;
}
