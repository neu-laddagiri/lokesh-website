"use client";

import dynamic from "next/dynamic";
import { StoryStill } from "@/components/v5/story/stage-still";
import { FEATURED_MODEL_SLUGS } from "./featured-slugs";

/**
 * A course page's own model, for a featured item that is not a project (a class project's story lives on its project
 * page). Each is its own chunk: a course page loads only its own. Its text renders on the server; its 3D scene loads
 * on approach (on a phone, after the first scroll or touch, with the course's still standing in where it has one).
 */
const STORIES = {
  fina2201: dynamic(() => import("./fina/fina-story").then((m) => m.FinaStory)),
  cs1200: dynamic(() => import("./cs1200/cs1200-story").then((m) => m.Cs1200Story)),
  cs1800: dynamic(() => import("./cs1800/cs1800-story").then((m) => m.Cs1800Story)),
  af3116: dynamic(() => import("./af3116/af3116-story").then((m) => m.Af3116Story)),
  cs1210: dynamic(() => import("./cs1210/cs1210-story").then((m) => m.Cs1210Story)),
} as const;

if (process.env.NODE_ENV !== "production" && Object.keys(STORIES).some((k) => !FEATURED_MODEL_SLUGS.has(k))) {
  console.warn("featured-model: every story’s course must be listed in featured-slugs.ts");
}

export function FeaturedModel({ slug }: { slug: string }) {
  const Story = STORIES[slug as keyof typeof STORIES];
  return Story ? (
    <StoryStill id={slug}>
      <Story />
    </StoryStill>
  ) : null;
}
