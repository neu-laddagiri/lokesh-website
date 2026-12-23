"use client";

import dynamic from "next/dynamic";
import { StoryStill } from "@/components/v5/story/stage-still";
import "./project-model.css";

/**
 * The model for a project's case page, if it has one. Each is its own chunk: a case page loads only its own. Its
 * text renders on the server; its 3D scene loads on approach (on a phone, after the first scroll or touch, with the
 * project's still standing in until then). Rifflect's is the v4 funnel chapter, which already models the selection
 * (195 schools, 11 candidates, 6 launch campuses, nine stability tests). A class project's story lives here, on its
 * project page; its course page links to it.
 */
const MODELS = {
  rifflect: dynamic(() =>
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
  "sec-football": dynamic(() => import("./sec/sec-story").then((m) => m.SecStory)),
  "costco-chile": dynamic(() => import("./costco/costco-story").then((m) => m.CostcoStory)),
  "banking-fraud": dynamic(() => import("./banking/banking-story").then((m) => m.BankingStory)),
  "shms-rollout": dynamic(() => import("./shms/shms-story").then((m) => m.ShmsStory)),
  cardedge: dynamic(() => import("./cardedge/cardedge-story").then((m) => m.CardedgeStory)),
  referee: dynamic(() => import("./referee/referee-story").then((m) => m.RefereeStory)),
  "ig-wrapped": dynamic(() => import("./igw/igw-story").then((m) => m.IgwStory)),
  "nfl-salary": dynamic(() => import("./nfl/nfl-story").then((m) => m.NflStory)),
  portfolio: dynamic(() => import("./portfolio/portfolio-story").then((m) => m.PortfolioStory)),
  "honors-storymap": dynamic(() => import("./honors/honors-story").then((m) => m.HonorsStory)),
  "tesla-vs-ford": dynamic(() => import("./teslaford/teslaford-story").then((m) => m.TeslafordStory)),
  "malaysia-poster": dynamic(() => import("./malaysia/malaysia-story").then((m) => m.MalaysiaStory)),
  "tshirt-campaign": dynamic(() => import("./tshirt/tshirt-story").then((m) => m.TshirtStory)),
  "spotify-match": dynamic(() => import("./spotifymatch/spotifymatch-story").then((m) => m.SpotifymatchStory)),
  "rate-shifts": dynamic(() => import("./rates/rates-story").then((m) => m.RatesStory)),
  "more-than-a-game": dynamic(() => import("./engw/engw-story").then((m) => m.EngwStory)),
  "seoul-nyc-tourism": dynamic(() => import("./seoulnyc/seoulnyc-story").then((m) => m.SeoulnycStory)),
  "vibe-check": dynamic(() => import("./vibecheck/vibecheck-story").then((m) => m.VibecheckStory)),
} as const;

export function ProjectModel({ id }: { id: string }) {
  const Model = MODELS[id as keyof typeof MODELS];
  return Model ? (
    <StoryStill id={id}>
      <Model />
    </StoryStill>
  ) : null;
}
