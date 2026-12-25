import { DRAWER_KINDS, type DrawerKind } from "../drawer/drawer-data";
import { ROWS, usesSkill } from "../laptop-data";
import C from "./cabinet.json";

/*
 * The projects page's filing cabinet: four drawers, one per kind of project (the /projects filters, in their order,
 * top to bottom), the projects of each kind on index cards inside it. The sizes come from cabinet.json, which the
 * model is built from too (tools/blender/v5/build_cabinet.py). Everything is in centimetres, in the cabinet's own
 * space: x across, y up from the desk, z toward the viewer from the plane of its front.
 */

export const CABINET = C;
/** It stands on the desk a little smaller than it was drawn, so it fits beside the laptop under the header. */
export const SIZE = 0.9;

/** An index card, and the coloured strip along its top that shows when the cards stand one behind another. */
export const FILE = { w: 10.6, h: 5.4, t: 0.045, r: 0.16, strip: 1.32 } as const;
/** How far the cards lean back, in radians. */
export const LEAN = (20 * Math.PI) / 180;

/** How far a drawer slides out: open, under the pointer, and the one left ajar once every card is filed. */
export const OUT = { open: 13.5, hover: 1.7, ajar: 2.6, skill: 2.3 } as const;

export type FileDrawer = {
  kind: DrawerKind;
  /** The word on its label and its button. */
  name: string;
  /** Its bottom edge over the desk. */
  y: number;
  /** Rows of the laptop's list, in the order they are read: the first at the back, the last at the front. */
  rows: readonly number[];
  /** Where each card's foot stands, measured from the drawer's front plane inward. */
  depth: readonly number[];
};

const NAMES: Record<string, string> = { analysis: "Analysis", consulting: "Strategy", research: "Research", apps: "Apps" };

/** Room for the cards' feet: behind the front, and short of the part that stays inside the cabinet. */
const FIRST = 1;
const LAST = 11.1;
const WIDEST = 2.3;

export const FILE_DRAWERS: readonly FileDrawer[] = DRAWER_KINDS.map((kind, i) => {
  const n = kind.cards.length;
  const gap = n > 1 ? Math.min(WIDEST, (LAST - FIRST) / (n - 1)) : 0;
  return {
    kind,
    name: NAMES[kind.id] ?? kind.label,
    y: C.drawer.first + (DRAWER_KINDS.length - 1 - i) * C.drawer.pitch,
    rows: kind.cards,
    depth: kind.cards.map((_, j) => FIRST + (n - 1 - j) * gap),
  };
});
if (FILE_DRAWERS.length !== C.drawer.count) throw new Error(`The cabinet has ${C.drawer.count} drawers for ${FILE_DRAWERS.length} kinds of project`);

/** Each row's drawer and its place in it. */
export const PLACE_OF: readonly { drawer: number; at: number }[] = ROWS.map((_, row) => {
  const drawer = FILE_DRAWERS.findIndex((d) => d.rows.includes(row));
  if (drawer < 0) throw new Error(`No drawer for ${ROWS[row].entry.id}`);
  return { drawer, at: FILE_DRAWERS[drawer].rows.indexOf(row) };
});

/** The drawers that hold a project using the skill. */
export function drawersWith(skill: string | null): readonly boolean[] {
  return FILE_DRAWERS.map((d) => !!skill && d.rows.some((r) => usesSkill(ROWS[r].entry.id, skill)));
}

/* ---------------------------------------------------------------- the filing */

/*
 * The order things happen in, as the opener scrolls: the drawers take turns from the bottom one up, so an open drawer
 * is never under another. One slides out, its cards leave their rows on the screen one after another and drop in, back
 * to front, and it slides shut as the next one comes out.
 */
const PULL = 0.9;
const LEAVE = 0.42;
const FLY = 1.6;
const EVERY = 0.4;
const SHUT = 0.8;

type Turn = { open: number; full: number; shut: number; done: number; cards: { from: number; to: number }[] };

const turns: Turn[] = [];
let clock = 0.2;
for (let d = FILE_DRAWERS.length - 1; d >= 0; d--) {
  const cards = FILE_DRAWERS[d].rows.map((_, j) => ({ from: clock + LEAVE + j * EVERY, to: clock + LEAVE + j * EVERY + FLY }));
  const shut = cards[cards.length - 1].to + 0.1;
  turns[d] = { open: clock, full: clock + PULL, shut, done: shut + SHUT, cards };
  clock = shut + 0.05;
}
const WHOLE = turns[0].done;

const smooth = (v: number) => v * v * (3 - 2 * v);
const part = (a: number, b: number, v: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));

/** How far a drawer is out while the cards are filed: 0 shut, 1 all the way. `filed` runs from 0 to 1. */
export function filingOut(drawer: number, filed: number) {
  const t = filed * WHOLE;
  const turn = turns[drawer];
  return smooth(part(turn.open, turn.full, t)) * (1 - smooth(part(turn.shut, turn.done, t)));
}

/** How far a card is from its row on the screen (0) to its place in the drawer (1). */
export function filingCard(drawer: number, at: number, filed: number) {
  const { from, to } = turns[drawer].cards[at];
  return part(from, to, filed * WHOLE);
}
