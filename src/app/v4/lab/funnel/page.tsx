import type { Metadata } from "next";
import { ChapterFunnel } from "@/components/v4/chapters/funnel/chapter-funnel";
import { display, mono } from "@/components/v4/fonts";
import "../../v4.css";

export const metadata: Metadata = {
  title: "The funnel (v4 lab)",
  robots: { index: false, follow: false },
};

/** Lab: "The funnel" on its own, with room to scroll in and out of it. */
export default function FunnelLab() {
  return (
    <div className={`v4 ${display.variable} ${mono.variable}`}>
      <section className="v4-next" aria-label="Lab">
        <p className="dk-kicker">v4 lab / Chapter 02 / The funnel</p>
        <h2>Scroll down to run the funnel.</h2>
      </section>
      <ChapterFunnel />
      <section className="v4-next" aria-label="End of lab">
        <p className="dk-kicker">End of chapter</p>
      </section>
    </div>
  );
}
