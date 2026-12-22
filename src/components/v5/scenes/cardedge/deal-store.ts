import { DEAL_MORE, MAX_DEALS, MC_SPOT } from "@/lib/v5/cardedge";

/**
 * What the page and the scene share: the deals the reader asked for beyond the story's 2,000 (the "Deal more"
 * button). The page reads a snapshot; the scene eases `shown` toward the target every frame while dealing.
 */
export type DealSnapshot = { extra: number };

const MAX_EXTRA = MAX_DEALS - MC_SPOT.deals;

export function createDealStore() {
  let snap: DealSnapshot = { extra: 0 };
  let shown = 0;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((f) => f());
  return {
    read: (): DealSnapshot => snap,
    /** Extra deals on the table right now (eased toward the target by the scene). */
    shown: () => shown,
    setShown(v: number) {
      shown = v;
    },
    canAdd: () => snap.extra < MAX_EXTRA,
    add() {
      if (snap.extra >= MAX_EXTRA) return;
      snap = { extra: Math.min(MAX_EXTRA, snap.extra + DEAL_MORE) };
      emit();
    },
    subscribe(f: () => void) {
      listeners.add(f);
      return () => {
        listeners.delete(f);
      };
    },
  };
}

export type DealStore = ReturnType<typeof createDealStore>;
