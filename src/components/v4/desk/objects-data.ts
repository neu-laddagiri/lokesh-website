/**
 * The desk. Every object is something from Lokesh's life, drawn at its real
 * size (centimetres), and each one opens the part of the site it stands for.
 * Facts on the objects come from the site's data files; nothing is typed
 * here that the rest of the site does not already say.
 */

export type DeskObjectId =
  | "pass"
  | "phone"
  | "cards"
  | "ball"
  | "index"
  | "deck"
  | "badge"
  | "pencil"
  | "ruler"
  | "whistle";

export type DeskObject = {
  id: DeskObjectId;
  /** Tooltip title. */
  label: string;
  /** One true sentence for the tooltip. */
  note: string;
  /** Where a click goes; null for props that only exist to be played with. */
  href: string | null;
  /** Footprint in cm at rest (x = width across the screen, z = depth down it). */
  size: readonly [number, number];
  /** Thickness in cm. */
  height: number;
  /** Collision circles in local cm: [x, z, radius]. */
  circles: readonly (readonly [number, number, number])[];
  /** Relative mass for pushes. */
  mass: number;
  /** Resting yaw in degrees (knolled objects sit square, 0 or 90). */
  yaw: number;
};

/** Circles along the long axis of a rectangle, so long things collide as capsules. */
function strip(w: number, d: number): [number, number, number][] {
  const long = Math.max(w, d);
  const short = Math.min(w, d);
  const r = short / 2;
  const n = Math.max(1, Math.round(long / short));
  const out: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : -long / 2 + r + ((long - 2 * r) * i) / (n - 1);
    out.push(w >= d ? [t, 0, r] : [0, t, r]);
  }
  return out;
}

export const DESK_OBJECTS: readonly DeskObject[] = [
  {
    id: "pass",
    label: "Boarding pass",
    note: "Boston to Athens through Dublin, for a summer term at the American College of Greece, May to June 2026.",
    href: "/greece-2026",
    size: [21, 8.2],
    height: 0.04,
    circles: strip(21, 8.2),
    mass: 0.6,
    yaw: 0,
  },
  {
    id: "phone",
    label: "IG Wrapped",
    note: "My app that reads an Instagram export in the browser, so it never leaves the device. Tested on a real one: 1,028 files, about 246 MB.",
    href: "/projects/ig-wrapped",
    size: [7.15, 14.7],
    height: 0.78,
    circles: strip(7.15, 14.7),
    mass: 2,
    yaw: 0,
  },
  {
    id: "cards",
    label: "Yellow card, red card",
    note: "Six years refereeing soccer, usually as the only official on the field.",
    href: "/#off-the-field",
    size: [9.4, 12.2],
    height: 0.18,
    circles: strip(9.4, 12.2),
    mass: 0.8,
    yaw: 0,
  },
  {
    id: "ball",
    label: "Tennis ball",
    note: "Four-year varsity tennis.",
    href: "/#off-the-field",
    size: [6.7, 6.7],
    height: 6.7,
    circles: [[0, 0, 3.35]],
    mass: 0.7,
    yaw: 0,
  },
  {
    id: "index",
    label: "Coursework",
    note: "19 courses over five terms, with 29 reports, models, and decks you can open.",
    href: "/coursework",
    size: [12.7, 8.4],
    height: 0.75,
    circles: strip(12.7, 8.4),
    mass: 1.4,
    yaw: 0,
  },
  {
    id: "deck",
    label: "Project cards",
    note: "Every project, each with its numbers and where they come from.",
    href: "/projects",
    size: [8.9, 8.8],
    height: 0.3,
    circles: strip(8.9, 8.8),
    mass: 0.9,
    yaw: 0,
  },
  {
    id: "badge",
    label: "Co-op badge",
    note: "Technology Services Group co-op at Verisk, January to June 2027.",
    href: "/#work",
    size: [5.4, 8.6],
    height: 0.1,
    circles: strip(5.4, 8.6),
    mass: 0.6,
    yaw: 0,
  },
  {
    id: "whistle",
    label: "Referee’s whistle",
    note: "My DS 3000 study of 380 Premier League matches: one season can’t show referees favor the home team.",
    href: "/coursework/ds3000",
    size: [8.1, 3.5],
    height: 1.3,
    // Barrel, mouthpiece, and the cord loop (modelled in Blender, tools/blender/build_whistle.py).
    circles: [
      [-0.79, -0.14, 1.05],
      [-2.4, -0.72, 0.5],
      [-3.5, -0.72, 0.45],
      [2.3, 0.25, 1.55],
    ],
    mass: 0.5,
    yaw: 0,
  },
  {
    id: "pencil",
    label: "Pencil",
    note: "Consulting for Rifflect: our team narrowed 195 New England schools to 6 launch campuses.",
    href: "/fbc",
    size: [17.6, 0.75],
    height: 0.7,
    circles: strip(17.6, 1.4),
    mass: 0.4,
    yaw: 90,
  },
  {
    id: "ruler",
    label: "Steel ruler",
    note: "30 cm. Everything on this desk is drawn to scale.",
    href: null,
    size: [30, 2.6],
    height: 0.08,
    circles: strip(30, 2.6),
    mass: 1,
    yaw: 0,
  },
];

export const DESK_BY_ID = Object.fromEntries(DESK_OBJECTS.map((o) => [o.id, o])) as Record<
  DeskObjectId,
  DeskObject
>;
