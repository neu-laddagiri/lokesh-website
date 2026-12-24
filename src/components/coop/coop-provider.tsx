"use client";

import dynamic from "next/dynamic";
import { useFailed } from "@/components/v4/desk/kit/hooks";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Quad } from "./coop-arrival";

/** Code-split: the card loads the first time something opens it. */
const CoopCard = guarded(dynamic(() => import("./coop-card").then((m) => m.CoopCard), { ssr: false }));

/** Code-split: visitors who never press play never download the player. */
const CoopFilm = guarded(dynamic(() => import("./film/coop-film").then((m) => m.CoopFilm), { ssr: false }));

type CoopContextValue = {
  /** Plays the film, then shows the card. Focus comes back to `trigger` when it closes, or to the hero's play button. */
  playIntro: (trigger?: HTMLElement | null) => void;
};

const CoopContext = createContext<CoopContextValue | null>(null);

export function useCoop(): CoopContextValue {
  const context = useContext(CoopContext);
  if (!context) throw new Error("useCoop must be used inside CoopProvider");
  return context;
}

/** The hero's play button: where focus returns when nothing else opened the film. */
export const PLAY_BUTTON_SELECTOR = "[data-coop-play]";

/** The film's last frame waits this long for the card's code. If it still isn't here, the page comes back instead. */
const CARD_WAIT = 5000;

/**
 * The co-op film and card. Nothing plays on its own: the hero's play button, the Work section's "Watch how I landed
 * it" and the command palette start it, and /?intro=1 forces it for testing (the button reads that on mount). The film
 * ends, or is skipped, on the card: it holds its last frame until the card is up behind it, then fades into it.
 */
export function CoopProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [filmKey, setFilmKey] = useState<number | null>(null);
  const [filmDone, setFilmDone] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  const [cardShown, setCardShown] = useState(false);
  /** Where the film left its badge, when it ran to the end: the card's badge starts there. */
  const [filmBadge, setFilmBadge] = useState<Quad | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const filmVisible = filmKey !== null;

  // Mount the card once it is first needed, then keep it for its exit animation.
  const [cardMounted, setCardMounted] = useState(false);
  if ((cardOpen || filmVisible) && !cardMounted) setCardMounted(true);

  // The film's code never came: go straight to the card, which tells the same story in words.
  const filmFailed = useFailed(CoopFilm);
  const cardFailed = useFailed(CoopCard);
  if (filmVisible && filmFailed) {
    setFilmKey(null);
    setFilmBadge(null);
    setCardOpen(true);
  }

  // A route change (the browser's back button still works under the overlay) closes everything.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setFilmKey(null);
    setCardOpen(false);
    setCardShown(false);
  }

  /** Focus goes back to whatever opened the film, or to the hero's play button. */
  const restoreFocus = useCallback(() => {
    const trigger = triggerRef.current;
    const target = trigger?.isConnected ? trigger : document.querySelector<HTMLElement>(PLAY_BUTTON_SELECTOR);
    triggerRef.current = null;
    window.requestAnimationFrame(() => target?.focus({ preventScroll: true }));
  }, []);

  const closeCard = useCallback(() => {
    setCardOpen(false);
    setCardShown(false);
    setFilmKey(null);
    restoreFocus();
  }, [restoreFocus]);

  const playIntro = useCallback((trigger?: HTMLElement | null) => {
    // Called without a trigger (the card's "Play the video"), focus still returns to the original one.
    if (trigger !== undefined) triggerRef.current = trigger;
    setCardOpen(false);
    setCardShown(false);
    setFilmDone(false);
    setFilmKey((key) => (key ?? 0) + 1);
  }, []);

  /** The film's end, Skip and Esc all land on the card. */
  const onFilmDone = useCallback((badge: Quad | null) => {
    setFilmBadge(badge);
    setFilmDone(true);
    setCardOpen(true);
  }, []);
  const onFilmGone = useCallback(() => setFilmKey(null), []);
  const onCardShown = useCallback(() => setCardShown(true), []);

  // The card's code never came (a dropped connection, or a newer version of the site): give the page back.
  useEffect(() => {
    if (!cardOpen || cardShown) return;
    const timer = window.setTimeout(closeCard, cardFailed ? 0 : CARD_WAIT);
    return () => window.clearTimeout(timer);
  }, [cardOpen, cardShown, cardFailed, closeCard]);

  /** "Play the video" on the card: focus still returns to whatever opened it the first time. */
  const replay = useCallback(() => playIntro(), [playIntro]);

  const value = useMemo(() => ({ playIntro }), [playIntro]);

  return (
    <CoopContext.Provider value={value}>
      {/* The page stays rendered underneath, but cannot be focused or read while something is on top. */}
      <div className="contents" inert={filmVisible || cardOpen || undefined}>
        {children}
      </div>
      {cardMounted ? (
        <CoopCard open={cardOpen} badgeFrom={filmBadge} onShown={onCardShown} onClose={closeCard} onReplay={replay} />
      ) : null}
      {filmVisible && <CoopFilm key={filmKey} done={filmDone} leaving={cardShown} onDone={onFilmDone} onGone={onFilmGone} />}
    </CoopContext.Provider>
  );
}
