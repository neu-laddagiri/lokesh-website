/**
 * The co-op search as a film, rendered in Blender (tools/blender/v5/coop_video): a wide cut and a tall cut for phones
 * held upright, the same 26.8 seconds each, with no sound. Every number and caption in it comes from
 * src/lib/coop-data.json. The captions file repeats the on-screen text, for anyone who wants it read out or enlarged.
 */
export const FILM = {
  wide: {
    src: "/v5/video/coop-search.mp4",
    poster: "/v5/video/coop-search.webp",
    width: 1920,
    height: 1080,
    // The badge's four corners in the last frame, clockwise from the top left (from the camera in build.py).
    badge: [[598, 131], [1148, 209], [988, 1012], [350, 905]],
  },
  tall: {
    src: "/v5/video/coop-search-phone.mp4",
    poster: "/v5/video/coop-search-phone.webp",
    width: 1080,
    height: 1920,
    badge: [[347, 484], [930, 569], [814, 1510], [85, 1376]],
  },
  captions: "/v5/video/coop-search.vtt",
  seconds: 26.8,
  /** The cutting mat at the film's edges, so letterboxing disappears into it. */
  mat: "#eeede6",
} as const;

/** The tall cut fits screens held upright; everything else gets the wide one. */
export const TALL_CUT = "(max-aspect-ratio: 4/5)";

/** "0:27": the film's length as the play buttons print it. */
export const FILM_CLOCK = (() => {
  const s = Math.round(FILM.seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
})();
export const FILM_SECONDS = Math.round(FILM.seconds);
