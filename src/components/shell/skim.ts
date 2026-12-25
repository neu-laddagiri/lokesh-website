import { flushSync } from "react-dom";
import { covers } from "./click-through";

/**
 * Skim mode: the page collapses to headlines and numbers (html[data-skim]).
 * Toggled from the hero button, the floating pill, or the command palette;
 * they stay in sync through the "site:skim" event. The change runs inside a
 * view transition so sections glide to their new places.
 */
export function isSkim() {
  return typeof document !== "undefined" && document.documentElement.hasAttribute("data-skim");
}

export function toggleSkim(update?: () => void) {
  const root = document.documentElement;
  const apply = () => {
    root.toggleAttribute("data-skim");
    update?.();
    window.dispatchEvent(new Event("site:skim"));
  };
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (typeof document.startViewTransition !== "function" || reduce) {
    apply();
    window.scrollTo({ top: 0 });
    return;
  }
  root.classList.add("skim-vt");
  const vt = covers(document.startViewTransition(() => flushSync(apply)));
  vt.finished.finally(() => root.classList.remove("skim-vt"));
}
