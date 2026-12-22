"use client";

import dynamic from "next/dynamic";

/**
 * The model story for a course's featured project, if it has one. Each story is its own chunk: a course page loads
 * only its own. The story's text renders on the server; its 3D scene loads on approach.
 */
const STORIES = {
  intb1203: dynamic(() => import("./costco/costco-story").then((m) => m.CostcoStory)),
  mgsc2301: dynamic(() => import("./sec/sec-story").then((m) => m.SecStory)),
} as const;

export function FeaturedModel({ slug }: { slug: string }) {
  const Story = STORIES[slug as keyof typeof STORIES];
  return Story ? <Story /> : null;
}
