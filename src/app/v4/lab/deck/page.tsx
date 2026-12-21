import type { Metadata } from "next";
import { ChapterDeck } from "@/components/v4/chapters/deck/chapter-deck";
import { display, mono } from "@/components/v4/fonts";
import "../../v4.css";

export const metadata: Metadata = {
  title: "The deck (v4 lab)",
  robots: { index: false, follow: false },
};

/** Chapter C alone, with a screen of mat above it so the deck scrolls in as it will after the hero. */
export default function DeckLab() {
  return (
    <div className={`v4 ${display.variable} ${mono.variable}`}>
      <section className="dck-lab-lead" aria-label="Lab note">
        <div className="dk-mat" aria-hidden="true" />
        <p className="dk-kicker">
          <span className="dk-dot" /> v4 lab / Chapter C
        </p>
        <h1>The deck, on its own</h1>
        <p className="dk-kicker">Scroll down: the cards deal as the section arrives</p>
      </section>
      <ChapterDeck />
      <section className="v4-next" aria-label="Next">
        <p className="dk-kicker">After the deck</p>
        <h2>The next chapter goes here.</h2>
      </section>
    </div>
  );
}
