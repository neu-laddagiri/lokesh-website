/**
 * The courses whose page has a model of its own (featured-model.tsx loads it). A plain module, so the server-rendered
 * course page can ask without loading the client one.
 */
export const FEATURED_MODEL_SLUGS: ReadonlySet<string> = new Set(["fina2201", "cs1200", "cs1800", "af3116", "cs1210"]);
