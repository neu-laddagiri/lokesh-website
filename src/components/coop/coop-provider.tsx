"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import type { CardEntrance } from "./coop-card";
import type { Camera } from "./intro/coop-map";

/** Code-split: the card loads the first time something opens it. */
const CoopCard = dynamic(() => import("./coop-card").then((m) => m.CoopCard), { ssr: false });

/** Code-split: visitors who never press play never download it or MapLibre. */
const CoopIntro = dynamic(() => import("./intro/coop-intro").then((m) => m.CoopIntro), {
  ssr: false,
});

type CoopContextValue = {
  /**
   * Plays the intro, or shows the card on its own with reduced motion. Focus
   * comes back to `trigger` when it closes, or to the hero's play button.
   */
  playIntro: (trigger?: HTMLElement | null) => void;
};

const CoopContext = createContext<CoopContextValue | null>(null);

export function useCoop(): CoopContextValue {
  const context = useContext(CoopContext);
  if (!context) throw new Error("useCoop must be used inside CoopProvider");
  return context;
}

/** The hero's play button: where focus returns when nothing else opened the intro. */
export const PLAY_BUTTON_SELECTOR = "[data-coop-play]";

/**
 * The co-op intro and card. Nothing plays on its own: the hero's play button
 * and the command palette start it, and /?intro=1 forces it for testing (the
 * button reads that on mount). Reduced motion gets the card instead.
 */
export function CoopProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [introKey, setIntroKey] = useState<number | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [entrance, setEntrance] = useState<CardEntrance>("fade");
  const [handoff, setHandoff] = useState<Camera | null>(null);
  const [logoPending, setLogoPending] = useState(false);
  const [panelReady, setPanelReady] = useState(false);
  const triggerRef = useRef<HTMLElement | null>(null);

  const introVisible = introKey !== null;

  // Mount the card once it is first needed, then keep it for its exit animation.
  const [cardMounted, setCardMounted] = useState(false);
  if ((cardOpen || introVisible) && !cardMounted) setCardMounted(true);

  // A route change (the browser's back button still works under the overlay) closes everything.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setIntroKey(null);
    setCardOpen(false);
    setLogoPending(false);
  }

  /** Focus goes back to whatever opened the intro, or to the hero's play button. */
  const restoreFocus = useCallback(() => {
    const trigger = triggerRef.current;
    const target = trigger?.isConnected ? trigger : document.querySelector<HTMLElement>(PLAY_BUTTON_SELECTOR);
    triggerRef.current = null;
    window.requestAnimationFrame(() => target?.focus({ preventScroll: true }));
  }, []);

  /** The card on its own, with a plain entrance and its own map camera. */
  const showCard = useCallback(() => {
    setEntrance("fade");
    setHandoff(null);
    setLogoPending(false);
    setCardOpen(true);
  }, []);

  const closeCard = useCallback(() => {
    setCardOpen(false);
    setIntroKey(null);
    setLogoPending(false);
    restoreFocus();
  }, [restoreFocus]);

  const playIntro = useCallback(
    (trigger?: HTMLElement | null) => {
      // Called without a trigger (the card's "Replay intro"), focus still returns to the original one.
      if (trigger !== undefined) triggerRef.current = trigger;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        showCard();
        return;
      }
      setCardOpen(false);
      setPanelReady(false);
      setIntroKey((key) => (key ?? 0) + 1);
    },
    [showCard],
  );

  /** The intro hands off: the card appears and its map panel picks up the intro's final camera. */
  const onLanding = useCallback((camera: Camera | null) => {
    setEntrance("handoff");
    setHandoff(camera);
    setLogoPending(true);
    setPanelReady(false);
    setCardOpen(true);
  }, []);

  const onLogoLanded = useCallback(() => setLogoPending(false), []);
  const onPanelReady = useCallback(() => setPanelReady(true), []);

  /** Skip, from any frame, lands on the same card. */
  const onSkip = useCallback(() => {
    showCard();
    setIntroKey(null);
  }, [showCard]);

  const onIntroEnd = useCallback(() => {
    setIntroKey(null);
    setLogoPending(false);
  }, []);

  /** "Replay intro" on the card: focus still returns to whatever opened it the first time. */
  const replay = useCallback(() => playIntro(), [playIntro]);

  const value = useMemo(() => ({ playIntro }), [playIntro]);

  return (
    <CoopContext.Provider value={value}>
      {/* The page stays rendered underneath, but cannot be focused or read while something is on top. */}
      <div className="contents" inert={introVisible || cardOpen || undefined}>
        {children}
      </div>
      {cardMounted ? (
        <CoopCard
          open={cardOpen}
          entrance={entrance}
          handoff={handoff}
          logoPending={logoPending}
          revealMap={!introVisible}
          onPanelReady={onPanelReady}
          onClose={closeCard}
          onReplay={replay}
        />
      ) : null}
      {introVisible && (
        <CoopIntro
          key={introKey}
          cardOpen={cardOpen}
          panelReady={panelReady}
          onLanding={onLanding}
          onLogoLanded={onLogoLanded}
          onSkip={onSkip}
          onEnd={onIntroEnd}
        />
      )}
    </CoopContext.Provider>
  );
}
