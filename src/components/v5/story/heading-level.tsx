"use client";

import { createContext, useContext, type ReactNode } from "react";

const Level = createContext<2 | 3>(3);

/**
 * A story's step titles are h3 under a section's heading (a course page's model). A page whose story is its main
 * content, right under the h1 (a project page), makes them h2, so the outline never skips a level.
 */
export function StoryHeadingLevel({ level, children }: { level: 2 | 3; children: ReactNode }) {
  return <Level.Provider value={level}>{children}</Level.Provider>;
}

export function useStoryHeadingLevel() {
  return useContext(Level);
}
