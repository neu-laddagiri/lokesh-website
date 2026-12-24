/** Krillion's own colours. */
export const KR = {
  abyss: "#050a14",
  shallow: "#101d33",
  ring: "#1b3050",
  foam: "#e8f1ff",
  drift: "#7d93b8",
  pink: "#ff5d8f",
  pinkDeep: "#7d1d3c",
  cyan: "#4de3ff",
} as const;

/** Each round's tier in Krillion's colours; a miss is grey-blue. */
export const TIER_COLOR: Readonly<Record<string, string>> = {
  plankton: "#8fa3c4",
  tooclever: "#ff9f43",
  schooler: "#4de3ff",
  rare: "#ff5252",
  deepcut: "#9d7bff",
  krillion: "#ffd166",
  miss: "#3d4f6e",
};
