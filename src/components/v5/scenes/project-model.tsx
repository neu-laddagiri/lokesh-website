"use client";

import dynamic from "next/dynamic";
import "./project-model.css";

/**
 * The model for a project's case page, if it has one. Each is its own chunk: a case page loads only its own. Its
 * text renders on the server; its 3D scene loads on approach. Rifflect's is the v4 funnel chapter, which already
 * models the selection (195 schools, 11 candidates, 6 launch campuses, nine stability tests). A project shared with a
 * course (SEC football and MGSC 2301) tells the same story in both places.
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
  "ig-wrapped": dynamic(() => import("./igw/igw-story").then((m) => m.IgwStory)),
  "nfl-salary": dynamic(() => import("./nfl/nfl-story").then((m) => m.NflStory)),
  portfolio: dynamic(() => import("./portfolio/portfolio-story").then((m) => m.PortfolioStory)),
} as const;

export function ProjectModel({ id }: { id: string }) {
  const Model = MODELS[id as keyof typeof MODELS];
  return Model ? <Model /> : null;
}
