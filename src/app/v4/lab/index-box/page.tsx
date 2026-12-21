import type { Metadata } from "next";
import { ChapterIndex } from "@/components/v4/chapters/index-box/chapter-index";
import { display, mono } from "@/components/v4/fonts";
import "../../v4.css";

export const metadata: Metadata = {
  title: "The index box (v4 lab)",
  robots: { index: false, follow: false },
};

/** Chapter D alone, between two short spacers so its scroll-in and scroll-out can be tested. */
export default function IndexBoxLab() {
  return (
    <div className={`v4 ${display.variable} ${mono.variable}`}>
      <section className="v4-next" aria-label="Before">
        <p className="dk-kicker">Lab / Chapter D</p>
        <h2>Scroll down to the index box.</h2>
      </section>
      <ChapterIndex />
      <section className="v4-next" aria-label="After">
        <p className="dk-kicker">Lab / End</p>
        <h2>The next chapter goes here.</h2>
      </section>
    </div>
  );
}
