/*
 * NFL salary vs. team performance as a model, in centimetres on the desk (Y up, the far side is -Z). Ten season
 * binders stand in a row; their pages become one ream, a sheet per game; a panel meter reads the midway correlation.
 * Only the site's numbers: ten seasons (2013 to 2022), about 2,633 games, about 0.13 at the midway check.
 */

export const SEASONS = Array.from({ length: 10 }, (_, k) => 2013 + k);
export const GAMES = 2633;
export const MIDWAY_R = 0.13;

/** A 3-ring binder standing on its end, spine toward the camera. */
export const BINDER = { w: 4.6, h: 29, d: 26, gap: 0.3, z: -17 } as const;
export const binderX = (k: number) => (k - 4.5) * (BINDER.w + BINDER.gap);

/** Letter paper at a tenth of a millimetre a sheet: 2,633 sheets stand about 26 cm. */
export const SHEET = { w: 21.6, d: 27.9, t: 0.01 } as const;
export const REAM = { x: -13, z: 17.5 } as const;

/** Which season's binder a sheet comes from: games in order, about 263 a season. */
export const seasonOf = (i: number) => Math.min(9, Math.floor((i * 10) / GAMES));

/** The panel meter: a tilted box with an arc scale from -1 to 1 over 100 degrees. */
export const METER = { x: 16.5, z: 19, w: 16, h: 11, d: 4.2, tilt: 0.42 } as const;
export const ARC = (100 * Math.PI) / 180;
export const needleAngle = (r: number) => -ARC / 2 + ((r + 1) / 2) * ARC;
