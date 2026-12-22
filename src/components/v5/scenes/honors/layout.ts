import MAP from "./map.json";

/*
 * The map table in centimetres on the desk (Y up, north is -Z): eastern Massachusetts at true proportions (1 cm =
 * MAP.kmPerCm km), cut along the state line, one MAP.layerCm card per MAP.stepMetres of height. map.json is written by
 * tools/blender/v5/build_honors.py with the model: every anchor is the top of the card under a place.
 */

type V3 = readonly [number, number, number];

export const SIZE = { w: MAP.widthCm, h: MAP.heightCm, margin: MAP.marginCm, base: MAP.baseCm } as const;
export const BASE = { w: MAP.widthCm + 2 * MAP.marginCm, h: MAP.heightCm + 2 * MAP.marginCm } as const;
export const LAYERS = MAP.layers;

/** JSON arrays have no length in their type: each anchor is checked once and kept as a point. */
const ANCHORS: ReadonlyMap<string, V3> = new Map(
  Object.entries(MAP.anchors).map(([id, a]): [string, V3] => {
    if (a.length !== 3) throw new Error(`Honors map: anchor ${id} is not a point`);
    return [id, [a[0], a[1], a[2]]];
  }),
);

export const anchorOf = (id: string): V3 => {
  const a = ANCHORS.get(id);
  if (!a) throw new Error(`Honors map: no anchor for ${id}`);
  return a;
};

/** The drafting pin (public/v5/models/map-pin.glb, 2.6 cm, tip at its origin), pushed 0.45 cm into the card. */
export const PIN = { scale: 1, push: 0.45, height: 2.6 } as const;
/** A pin head's top, above the card it stands in. */
export const HEAD_TOP = PIN.height * PIN.scale - PIN.push;

/** The places pinned on the map, his first: the strings run from the hometowns to the hospital. */
export const MINE = ["weymouth", "milford", "northeastern"] as const;
export const ORG_PINS = ["bch", "dwl", "mym", "home"] as const;
export const BEYOND_PINS = ["jed", "ctl"] as const;
export const STRINGS = ["weymouth", "milford"] as const;
/** Map distance each string covers, for drawing it at one speed. */
export const STRING_CM: Readonly<Record<(typeof STRINGS)[number], number>> = MAP.strings;

/** Where a word stands over a pin: a little above its head. */
export const overPin = (id: string, lift = 0.35): V3 => {
  const [x, y, z] = anchorOf(id);
  return [x, y + HEAD_TOP + lift, z];
};
