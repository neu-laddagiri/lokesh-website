/** The four reliefs on the table and what is pinned on them. Desk centimetres; +x is east, +z is south. */

export type V3 = readonly [number, number, number];

export type RegionId = "athens" | "santorini" | "crete" | "rome";

export const REGION_IDS: readonly RegionId[] = ["athens", "santorini", "crete", "rome"];

/** Where each relief lies (its centre), its size, and what a centimetre of it is. */
export const REGIONS: Readonly<Record<RegionId, { name: string; scale: string; at: readonly [number, number]; size: readonly [number, number] }>> = {
  athens: { name: "Athens", scale: "1 cm is 200 m", at: [-14, -13], size: [23.7, 18.8] },
  santorini: { name: "Santorini", scale: "1 cm is 800 m", at: [12.6, -11.4], size: [19.1, 22.1] },
  crete: { name: "Western Crete", scale: "1 cm is 3 km", at: [-14.2, 13.4], size: [23.3, 19.9] },
  rome: { name: "Rome", scale: "1 cm is 340 m", at: [12.6, 14.6], size: [22.4, 20.8] },
};

/** Every pin: its spot on its own relief (from the models' anchors, tools/blender/v5/build_terrain.py). */
export type Pin = { id: string; region: RegionId; at: V3; /** Its words on the stage. */ name: string };

export const PINS: readonly Pin[] = [
  { id: "acropolis", region: "athens", at: [-1.54, 2.4, 1.94], name: "The Acropolis" },
  { id: "plaka", region: "athens", at: [-1.23, 1.28, 0], name: "Plaka" },
  { id: "lycabettus", region: "athens", at: [5.75, 4, -3.82], name: "Lycabettus Hill" },
  { id: "areopagus", region: "athens", at: [-2.85, 1.76, 1.49], name: "Areopagus" },
  { id: "oia", region: "santorini", at: [-3.89, 0.64, -7.82], name: "Oia" },
  { id: "chania", region: "crete", at: [4.31, 0.16, -2.47], name: "Chania" },
  { id: "seitan", region: "crete", at: [9.63, 0.16, -3.74], name: "Seitan Limania" },
  { id: "elafonissi", region: "crete", at: [-10.08, 0.16, 6.57], name: "Elafonissi" },
  { id: "rome", region: "rome", at: [3.95, 0.8, 3.19], name: "Colosseum" },
  { id: "forum", region: "rome", at: [2.27, 0.48, 2.44], name: "Forum" },
  { id: "pantheon", region: "rome", at: [0.22, 0.64, 0.46], name: "Pantheon" },
  { id: "navona", region: "rome", at: [-0.71, 0.64, 0.26], name: "Piazza Navona" },
  { id: "angelo", region: "rome", at: [-2.36, 0.48, -1.01], name: "Castel Sant'Angelo" },
  { id: "peters", region: "rome", at: [-5.38, 1.28, -0.72], name: "St. Peter's" },
];

/** Rome was one day, from St. Peter's in the morning to the Colosseum in the afternoon: a string from pin to pin. */
export const WALK: readonly string[] = ["peters", "angelo", "navona", "pantheon", "forum", "rome"];

/** The places, in the order of the list. A pick is a place's number here, from 1; 0 is the whole table. */
export const PLACE_IDS = ["acropolis", "plaka", "lycabettus", "areopagus", "oia", "chania", "seitan", "elafonissi", "rome"] as const;

export const PIN_H = 1.25;

/** A pin's foot on the table. */
export function footOf(pin: Pin): V3 {
  const [x, z] = REGIONS[pin.region].at;
  return [x + pin.at[0], pin.at[1], z + pin.at[2]];
}

/** How each place is looked at: the way the camera faces it from (degrees from south, west positive), its height and distance. */
type View = { bearing: number; up: number; dist: number; look?: V3 };

// From these no pin hides another, or stands under the stage's button, on any screen.
const VIEWS: Readonly<Record<string, View>> = {
  acropolis: { bearing: 44, up: 32, dist: 25, look: [1, 1.2, 0.2] },
  plaka: { bearing: -34, up: 36, dist: 20, look: [-1.4, 2, 0.8] },
  lycabettus: { bearing: 48, up: 27, dist: 29 },
  areopagus: { bearing: 76, up: 29, dist: 20, look: [-1.9, 1.3, 1.5] },
  oia: { bearing: 52, up: 31, dist: 31, look: [0.4, 0.4, -4.6] },
  chania: { bearing: -10, up: 40, dist: 26 },
  seitan: { bearing: -34, up: 34, dist: 23 },
  elafonissi: { bearing: -12, up: 36, dist: 24, look: [-8, 0.4, 4.4] },
  rome: { bearing: -22, up: 44, dist: 27, look: [-0.7, 0.6, 1] },
};

export type Look = { look: V3; bearing: number; up: number; dist: number; region: RegionId | null; pin: string | null };

/** The camera for a pick, on a stage this wide for its height. */
export function lookAt(pick: number, aspect: number): Look {
  const id = PLACE_IDS[pick - 1];
  // The whole table: from lower down on a wide, short stage (a phone held sideways), where its depth is what has to fit.
  const view: View = VIEWS[id] ?? (aspect > 1.9 ? { bearing: 0, up: 38, dist: 72 } : { bearing: 0, up: 57, dist: 94 });
  const pin = PINS.find((p) => p.id === id);
  const dist = view.dist * Math.max(1, (pin ? 0.92 : 1.2) / aspect);
  let look: V3 = [-0.4, 0, 1.6];
  if (pin) {
    const [x, z] = REGIONS[pin.region].at;
    const l = view.look ?? [pin.at[0], pin.at[1] * 0.6, pin.at[2]];
    look = [x + l[0], l[1], z + l[2]];
  }
  return { look, bearing: view.bearing, up: view.up, dist, region: pin?.region ?? null, pin: pin?.id ?? null };
}
