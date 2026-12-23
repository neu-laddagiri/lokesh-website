/*
 * Vibe Check as a model, in centimetres on the desk (Y up, the far side is -Z), the v4 desk convention. A birch-ply
 * base holds a steel rack with two clear acrylic shelves: the app's pages stand on the top shelf as printed screens
 * (the Streamlit front end), the FastAPI back end and its cache sit on the middle shelf, and SQLite is a card cabinet
 * on the base, a drawer per genre. A lift in the shelves' front right corner carries each request down and back.
 * tools/blender/v5/build_vibecheck.py builds the same parts to these numbers.
 */

export type V3 = readonly [number, number, number];

/** The plinth: birch ply on four feet. Everything stands on its top. */
export const BASE = { x0: -26, x1: 26, z0: -17, z1: 15, y0: 0.3, y1: 2.1 } as const;
export const FLOOR = BASE.y1;

/** The rack: four steel posts, and the rails each shelf slides in on. */
export const POST = { x: 22.7, zf: 0.7, zb: -14.7, r: 0.6, top: 36.4 } as const;

/** Clear acrylic shelves. The front right corner is cut away for the lift's shaft. */
export const SHELF = { x0: -21.9, x1: 21.9, z0: -14.5, z1: 0.5, t: 0.8, notchX: 16.0, notchZ: -10.6 } as const;
/** Each shelf's underside, and its top (where things stand). */
export const MID = 17.0;
export const TOP = 28.6;
export const MID_Y = MID + SHELF.t;
export const TOP_Y = TOP + SHELF.t;

/** The lift: a car riding two rods at the back of the shaft; its stops are the car's floor heights. */
export const CAR = { x: 18.3, z: -7.2, w: 3.6, d: 3.6, h: 3.0, floor: 0.3 } as const;
export const RODS = { x: [17.3, 19.3] as const, z: -9.9, r: 0.25, top: 35.2 } as const;
// (STOP is defined below, once the cabinet's drawers are placed: the database stop is level with the asked drawer.)
/** Where the cable meets the pulley's wheel, above the top bracket; it hangs straight down to the car's eye. */
export const PULLEY: V3 = [CAR.x, RODS.top + 1.62, RODS.z];
/** The car's eye, from the car's origin. */
export const EYE = { y: CAR.h + 0.72, z: RODS.z - CAR.z } as const;

/** SQLite: a card cabinet, 19 columns by 6 rows of drawers, one drawer per genre. */
export const CAB = { x0: -21.4, x1: 15.4, z0: -14.0, z1: -2.0, h: 13.3, cols: 19, rows: 6, wall: 0.7, plinth: 0.5 } as const;
export const GENRES = CAB.cols * CAB.rows;
const PX = (CAB.x1 - CAB.x0 - 2 * CAB.wall) / CAB.cols;
const PY = (CAB.h - CAB.plinth - 2 * CAB.wall) / CAB.rows;
/** A drawer's slot (column 0 at the left, row 0 at the bottom): the centre of its front, in the cabinet's place. */
export const slotX = (c: number) => CAB.x0 + CAB.wall + PX * (c + 0.5);
export const slotY = (r: number) => FLOOR + CAB.plinth + CAB.wall + PY * (r + 0.5);
/** Where the cabinet slides in from, in front of its place. */
export const CAB_FROM = 46;
/** A drawer's front (birch) and how far one is pulled out to be read. */
export const DRAWER = { w: PX - 0.2, h: PY - 0.2, t: 0.3, depth: 11, out: 5.2 } as const;
/** The genre the story's request asks for: the drawer nearest the lift. */
export const ASKED = { c: CAB.cols - 1, r: 3 } as const;
/** The top of the index cards inside a drawer, above its slot's centre. */
export const CARDS_TOP = 0.44;

/**
 * The car's stops (its origin, the floor's underside): the front end, the back end, and the database, where the car's
 * floor is level with the asked drawer's cards.
 */
export const STOP = { db: slotY(ASKED.r) - 0.69 - CAR.floor, mid: MID_Y - CAR.floor, top: TOP_Y - CAR.floor } as const;

/** FastAPI: a graphite block on the middle shelf, six endpoint ports along its front. */
export const API = { x0: -20.4, x1: 9.6, h: 4.8, z0: -12.6, z1: -3.4 } as const;
export const API_FEET = 0.15;
export const PORTS = { y: MID_Y + API_FEET + 2.3, x: [-13.2, -9.8, -6.4, -3.0, 0.4, 3.8] as const, z: API.z1 } as const;
/** The back end's steel plate (its print's place) and its top. */
export const API_PLATE = { x: -17.6, y: MID_Y + API_FEET + 2.3, w: 4.4, h: 2.5 } as const;
export const API_TOP = MID_Y + API_FEET + API.h;
/** Which port the story calls the genres endpoint (his). */
export const GENRES_PORT = 1;
/** The cache: a clear box with a lid, beside the shaft. */
export const CACHE = { x0: 11.0, x1: 15.4, h: 4.4, z0: -9.8, z1: -4.6, t: 0.25 } as const;
/** Where the shelves slide in from, in front of their places. */
export const SHELF_FROM = 48;

/** The front end: four printed screens on stands, the home page first. */
export const CARD = { w: 7.8, h: 5.4, t: 0.1, tilt: 0.17, z: -6.4, standH: 1.0, slot: 0.75 } as const;
export const PAGES = [
  { id: "home", x: -16.6 },
  { id: "mood", x: -7.4 },
  { id: "profile", x: 1.8 },
  { id: "explorer", x: 11.0 },
] as const;
export type PageId = (typeof PAGES)[number]["id"];

/** The Popularity Explorer's ten ranges: a rail in front of its screen, a knob that steps along it. */
export const RANGES = 10;
export const SLIDER = { x: 11.0, z: -2.2, w: 8.4, h: 0.5, d: 1.0 } as const;
export const rangeX = (k: number) => SLIDER.x - SLIDER.w / 2 + 0.4 + (SLIDER.w - 0.8) * ((k + 0.5) / RANGES);

/** The load script: a graphite machine on the base's front left, the cleaning cartridge in its top. */
export const LOADER = { x: -20.6, z: 6.4, w: 7.6, h: 6.0, d: 6.0 } as const;
/** The steel mouth the drawers leave by, on the loader's top toward the cabinet. */
export const LOADER_MOUTH: V3 = [LOADER.x + 1.2, FLOOR + LOADER.h + 0.75, LOADER.z - 1.55];
export const CARTRIDGE = { w: 3.6, h: 2.8, t: 0.9, x: LOADER.x - 1.4, z: LOADER.z + 1.0 } as const;

/** The README, lying on the base. */
export const README = { x: -8.6, z: 8.4, w: 6.0, d: 8.4, t: 0.35, yaw: 0.12 } as const;

/** The tests: a birch block of 51 holes, 17 by 3, on the base's front right. */
export const TESTS = { n: 51, cols: 17, rows: 3, x0: 2.7, z0: 8.45, pitch: 0.95, h: 0.7 } as const;
export const pinX = (i: number) => TESTS.x0 + (i % TESTS.cols) * TESTS.pitch;
export const pinZ = (i: number) => TESTS.z0 + Math.floor(i / TESTS.cols) * TESTS.pitch;
export const TEST_BLOCK = {
  x: TESTS.x0 + ((TESTS.cols - 1) * TESTS.pitch) / 2,
  z: TESTS.z0 + ((TESTS.rows - 1) * TESTS.pitch) / 2,
  w: (TESTS.cols - 1) * TESTS.pitch + 1.3,
  d: (TESTS.rows - 1) * TESTS.pitch + 1.3,
} as const;

/** The repo's nameplate on the base's front edge. */
export const NAMEPLATE = { x: 0, y: (BASE.y0 + BASE.y1) / 2, z: BASE.z1, w: 17, h: 1.05 } as const;
