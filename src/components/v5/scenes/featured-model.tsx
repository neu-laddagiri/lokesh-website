"use client";

import dynamic from "next/dynamic";

/**
 * A course page's own model, for a featured item that is not a project (a class project's story lives on its project
 * page). Each is its own chunk: a course page loads only its own. Its text renders on the server; its 3D scene loads
 * on approach.
 */
const STORIES = {
  fina2201: dynamic(() => import("./fina/fina-story").then((m) => m.FinaStory)),
} as const;

export function FeaturedModel({ slug }: { slug: string }) {
  const Story = STORIES[slug as keyof typeof STORIES];
  return Story ? <Story /> : null;
}
