/** The home laptop's page windows, 0 to 1 across its pinned track: the build, the cards flying out, the drawer. */
export const PAGE = {
  build: [0.0, 0.7],
  cards: [0.72, 0.84],
  drawer: [0.84, 1.0],
} as const;

/** The build's first shot (cm; see SHOTS in the scene), and the phone's: from lower, further down the frame, closer. */
export const OPENING = { pos: [-20, 58, 38], look: [11, 0, 0], fov: 30, fit: 1.6 } as const;
export const PHONE_OPENING = { pos: [-16, 60.9, 34.2], look: [11, 8, 0], fov: 30, fit: 1.36 } as const;
/** The laptop stands a little right of the desk's middle. */
export const LAPTOP_X = 11;
