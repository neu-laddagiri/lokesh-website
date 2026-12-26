"use client";

import dynamic from "next/dynamic";
import { useBackCloses } from "@/components/shell/back-closes";
import { useFailed } from "@/components/v4/desk/kit/hooks";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import type { Quad } from "./coop-arrival";
import type { FilmProps } from "./film/coop-film";

/** Code-split: the card loads the first time something opens it. */
const CoopCard = guarded(dynamic(() => import("./coop-card").then((m) => m.CoopCard), { ssr: false }));

/** Code-split: visitors who never press play never download the player. This is it, once it is here. */
let player: ComponentType<FilmProps> | null = null;
const loadFilm = () => import("./film/coop-film").then((m) => (player = m.CoopFilm));
const LateFilm = dynamic(loadFilm, { ssr: false });

/** A part React has to wait for comes 300 ms late at best, so the player is drawn directly whenever it is here. */
const CoopFilm = guarded(function Film(props: FilmProps) {
  const [Here] = useState(() => player);
  return Here ? <Here {...props} /> : <LateFilm {...props} />;
});

/** Fetches the player when someone is about to press play (`onPointerEnter`, `onFocus`). */
export function warmFilm() {
  loadFilm().catch(() => {});
}

type CoopContextValue = {
  /**
   * Plays the film, which grows out of `trigger`, then shows the card. Focus comes back to `trigger` when that closes,
   * or to the hero's play button.
   */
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
  const [filmFrom, setFilmFrom] = useState<HTMLElement | null>(null);
  const [filmDone, setFilmDone] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  const [cardShown, setCardShown] = useState(false);
  /** Where the film left its badge, when it ran to the end: the card's badge starts there. */
  const [filmBadge, setFilmBadge] = useState<Quad | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const filmVisible = filmKey !== null;

  // The card's code is fetched once the film stands open, so nothing holds that up. Mounted, it stays for its exit.
  const [cardMounted, setCardMounted] = useState(false);
  if (cardOpen && !cardMounted) setCardMounted(true);
  const onFilmOpen = useCallback(() => setCardMounted(true), []);

  // The film's code never came: go straight to the card, which tells the same story in words.
  const filmFailed = useFailed(CoopFilm);
  const cardFailed = useFailed(CoopCard);
  if (filmVisible && filmFailed) {
    setFilmKey(null);
    setFilmBadge(null);
    setCardOpen(true);
  }

  // A route change closes everything.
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

  // Back gives the page back, from the film as well as from its card.
  useBackCloses(filmVisible || cardOpen, closeCard);

  /** Starts the film out of a button, or with a fade when there is none. */
  const play = useCallback((from: HTMLElement | null) => {
    const page = window.location.pathname;
    const start = () => {
      // The code took so long that they have gone on to another page.
      if (window.location.pathname !== page) return;
      setFilmFrom(from);
      setCardOpen(false);
      setCardShown(false);
      setFilmDone(false);
      setFilmKey((key) => (key ?? 0) + 1);
    };
    if (player) start();
    else loadFilm().then(start, start);
  }, []);
  const playIntro = useCallback(
    (trigger?: HTMLElement | null) => {
      if (trigger !== undefined) triggerRef.current = trigger;
      play(trigger ?? null);
    },
    [play],
  );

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


  const value = useMemo(() => ({ playIntro }), [playIntro]);

  return (
    <CoopContext.Provider value={value}>
      {/* The page stays rendered underneath, but cannot be focused or read while something is on top. */}
      <div className="contents" inert={filmVisible || cardOpen || undefined}>
        {children}
      </div>
      {cardMounted ? (
        <CoopCard open={cardOpen} badgeFrom={filmBadge} onShown={onCardShown} onClose={closeCard} onReplay={play} />
      ) : null}
      {filmVisible && <CoopFilm key={filmKey} from={filmFrom} done={filmDone} leaving={cardShown} onOpen={onFilmOpen} onDone={onFilmDone} onGone={onFilmGone} />}
    </CoopContext.Provider>
  );
}
