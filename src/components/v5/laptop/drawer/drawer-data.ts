import { CARD_TAB_SLOTS, guideTabCenter } from "@/components/v4/chapters/index-box/index-data";
import { DECK, FILTERS, numberWord, type DeckEntry } from "@/components/v4/chapters/deck/deck-data";
import type { CaseKind } from "@/lib/project-cases";

/*
 * The projects' card-file drawer on the home page: the same 5 x 3 in box as the coursework index box, with one
 * pressboard divider per kind of project (the /projects filters, in their order) and the projects behind it in the
 * deck's order. Every word printed comes from the deck (deck-data.ts), so nothing here drifts from /projects.
 */

export type DrawerKind = {
  id: CaseKind;
  /** "Strategy and planning" */
  label: string;
  /** What the divider's tab says. */
  tab: string;
  color: string;
  ink: string;
  /** Where the divider's tab sits, cm from the centre as you face it. */
  tabX: number;
  /** Indexes into DECK, front to back. */
  cards: number[];
  /** The divider's place among the items. */
  item: number;
};

export type DrawerItem =
  | { index: number; kind: "guide"; k: number }
  | { index: number; kind: "card"; k: number; deck: number; tabX: number; tab: string };

/** The divider colours, the same family as the index box's terms. */
const COLORS: Record<CaseKind, { color: string; ink: string; tab: string }> = {
  analysis: { color: "#ffd21f", ink: "#161616", tab: "ANALYSIS" },
  consulting: { color: "#e2302a", ink: "#fbf8f0", tab: "STRATEGY" },
  research: { color: "#2f6fe4", ink: "#fbf8f0", tab: "RESEARCH" },
  apps: { color: "#1f9d6b", ink: "#fbf8f0", tab: "APPS" },
};

const COURSE_CODE = /^[A-Z]{2,4} \d{4}$/;

/** What a card's tab says: a short name, the course code for a class project, or the name's first word. */
export function tabOf(d: DeckEntry) {
  const name = d.print.title;
  if (name.length <= 12) return name.toUpperCase();
  const first = d.print.kicker.split(" / ")[0];
  if (COURSE_CODE.test(first)) return first;
  return name.split(" ")[0].toUpperCase();
}

function build() {
  const kinds: DrawerKind[] = [];
  const items: DrawerItem[] = [];
  const ids = FILTERS.map((f) => f.id).filter((id): id is CaseKind => id !== "all");
  ids.forEach((id) => {
    const label = FILTERS.find((f) => f.id === id)!.label;
    const cards = DECK.map((d, i) => (d.entry.kind === id ? i : -1)).filter((i) => i >= 0);
    if (!cards.length) return;
    const kk = kinds.length;
    const tabX = guideTabCenter(Math.round((kk * 4) / Math.max(1, ids.length - 1)));
    const guide = items.length;
    items.push({ index: guide, kind: "guide", k: kk });
    // Card tabs step across the three 1/3-cut slots, starting away from the divider's tab so both read.
    const start = CARD_TAB_SLOTS.findIndex((s) => Math.abs(s - tabX) > 2.6);
    cards.forEach((deck, j) => {
      items.push({
        index: items.length,
        kind: "card",
        k: kk,
        deck,
        tabX: CARD_TAB_SLOTS[(start + j) % CARD_TAB_SLOTS.length],
        tab: tabOf(DECK[deck]),
      });
    });
    kinds.push({ id, label, ...COLORS[id], tabX, cards, item: guide });
  });
  return { kinds, items };
}

const built = build();

export const DRAWER_KINDS: readonly DrawerKind[] = built.kinds;
export const DRAWER_ITEMS: readonly DrawerItem[] = built.items;
export const DRAWER_COUNT = DRAWER_ITEMS.length;
export const PROJECT_COUNT = DECK.length;

/** The box's front label. */
export const DRAWER_LABEL = { title: "Projects", span: `${PROJECT_COUNT} projects / ${DRAWER_KINDS.length} kinds` } as const;

/** "Four kinds", for the copy. */
export const KINDS_WORD = numberWord(DRAWER_KINDS.length);

/*
 * The drawer's continuous state: 0 the box whole, k (1..K) the k-th divider at the front, K + 1 every card upright
 * again. The home page's scroll and the step buttons drive it.
 */
export const DRAWER_STATES = DRAWER_KINDS.length + 2;
export const DRAWER_ALL = DRAWER_STATES - 1;
