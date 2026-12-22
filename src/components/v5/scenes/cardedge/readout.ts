import { MOVE, count, pct, reading } from "@/lib/v5/cardedge";

/**
 * The run's readout on the stage (deals, flushes made, estimate, 95% interval, the move). Written straight into the
 * DOM, by the scene each frame or by the stage when there is no scene; React renders it once and never again, so
 * the two never fight over it.
 */
export type ReadoutEls = { root: HTMLElement | null; fields: Map<string, HTMLElement> };

export function findReadout(stage: HTMLElement): ReadoutEls {
  const root = stage.querySelector<HTMLElement>("[data-readout]");
  const fields = new Map<string, HTMLElement>();
  root?.querySelectorAll<HTMLElement>("[data-ro]").forEach((el) => fields.set(el.dataset.ro!, el));
  return { root, fields };
}

const put = (els: ReadoutEls, key: string, text: string) => {
  const el = els.fields.get(key);
  if (el && el.textContent !== text) el.textContent = text;
};

/** Shows the run after n deals. The panel shows once the first deal has landed. */
export function writeReadout(els: ReadoutEls, n: number) {
  const root = els.root;
  if (!root) return;
  const shown = n >= 1;
  if (shown !== (root.dataset.shown === "")) {
    if (shown) root.dataset.shown = "";
    else delete root.dataset.shown;
  }
  if (!shown) return;
  const r = reading(n);
  put(els, "deals", count(r.n));
  put(els, "hits", count(r.hits));
  put(els, "est", pct(r.p));
  put(els, "ci", `${pct(r.lo)} to ${pct(r.hi)}`);
  put(els, "move", MOVE[r.verdict]);
  if (root.dataset.move !== r.verdict) root.dataset.move = r.verdict;
}
