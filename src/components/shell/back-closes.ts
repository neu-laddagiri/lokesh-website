"use client";

import { usePathname } from "next/navigation";
import { useEffect, useEffectEvent } from "react";

/*
 * Back closes what is open over the page (the phone's menu, search, the film and its card, a report, a photo), as it
 * does in an app, instead of leaving the page under it.
 *
 * While something is open the history has one more step, for the same page. Back uses that step up and closes the layer
 * on top. Closed any other way, the step is taken out again. It is all settled a moment after a change, so that search
 * opened from the menu finds the menu's step still there.
 *
 * These steps are nobody else's business: the framework would restore the page it is already on, and a story would
 * think its reader had come back to it. So this listens first (capture, from the header's own code) and tells no one.
 *
 * The page under a layer stays as it is (data-covered on <html>: play-once.ts gives no scroll back meanwhile), because
 * the step remembers how far down it was.
 */

type Layer = { close: () => void };

const layers: Layer[] = [];
/** The page the step belongs to. */
let page = "";
let timer = 0;
/** Our own way back over the step is under way: the next popstate is it, not a reader's press. */
let returning = 0;
/** A link in a layer is putting its page in the step's place, so the step stays. */
let taken = false;
/** What waits until the step is out. */
let after: (() => void) | null = null;

const onStep = () => (history.state as { layer?: boolean } | null)?.layer === true;

function settle() {
  if (returning) return;
  if (!onStep()) {
    taken = false;
    if (!layers.length) return;
    page = location.href;
    // Without an address the framework copies its own notes in, so the step still counts as one of its pages.
    history.pushState({ layer: true }, "");
  } else if (!layers.length && !taken) {
    // Should the browser never answer, Back must not stay ours.
    returning = window.setTimeout(() => (returning = 0), 1000);
    history.back();
  }
}

function settleSoon() {
  document.documentElement.toggleAttribute("data-covered", layers.length > 0);
  window.clearTimeout(timer);
  timer = window.setTimeout(settle, 0);
}

/** The page has gone nowhere, so the browser leaves it where it is, too. It asks right after it has told us. */
function stay() {
  const y = scrollY;
  history.scrollRestoration = "manual";
  requestAnimationFrame(() => {
    history.scrollRestoration = "auto";
    // Firefox had made up its mind before.
    if (Math.abs(scrollY - y) > 1) scrollTo({ top: y, behavior: "instant" });
  });
}

function onPop(event: PopStateEvent) {
  if (returning) {
    window.clearTimeout(returning);
    returning = 0;
    event.stopImmediatePropagation();
    stay();
    settleSoon();
    const then = after;
    after = null;
    if (then) requestAnimationFrame(() => requestAnimationFrame(then));
  } else if (layers.length && location.href === page) {
    event.stopImmediatePropagation();
    stay();
    // Taken off the list first: some go back to their place on the page before they are gone.
    layers.pop()!.close();
    settleSoon();
  } else if (layers.length) {
    // Several steps at once, to another page.
    for (const layer of layers.splice(0)) layer.close();
  } else if (onStep()) {
    // Forward, onto a step with nothing open.
    event.stopImmediatePropagation();
    stay();
    settleSoon();
  }
}

if (typeof window !== "undefined") addEventListener("popstate", onPop, { capture: true });
/** A page loaded again with something open still has the step, and nothing open. The header sees to it once it runs. */
let looked = false;

/** While `open`, Back calls `close` instead of leaving the page. */
export function useBackCloses(open: boolean, close: () => void) {
  const onBack = useEffectEvent(close);
  // Still open on another page (a slow one arrived under it): that page gets a step of its own.
  const path = usePathname();
  useEffect(() => {
    if (!looked) settleSoon();
    looked = true;
    if (!open) return;
    const layer = { close: () => onBack() };
    layers.push(layer);
    settleSoon();
    return () => {
      const at = layers.indexOf(layer);
      if (at >= 0) layers.splice(at, 1);
      settleSoon();
    };
  }, [open, path]);
}

/**
 * For a link inside a layer, right before it opens its page here: the new page takes the step's place (navigate with
 * `replace`), so Back leads from it to this page. False when there is no step to take.
 */
export function takeStep() {
  taken = onStep();
  return taken;
}

/** For something that scrolls the page as a layer closes: runs once the step is out, or the browser would undo it. */
export function afterStep(then: () => void) {
  if (onStep()) after = then;
  else then();
}
