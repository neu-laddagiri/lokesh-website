import type { Metadata } from "next";
import { display, mono } from "@/components/v4/fonts";
import { V4Header } from "@/components/v4/shell/v4-header";
import { SmoothScroll } from "@/components/v4/shell/smooth-scroll";
import { ChapterField } from "@/components/v4/chapters/field/chapter-field";
import "../../v4.css";

export const metadata: Metadata = {
  title: "Off the field (v4 lab)",
  robots: { index: false, follow: false },
};

/** Test page: chapter F alone, between two plain spacers, with the real header and scrolling. */
export default function FieldLab() {
  return (
    <div className={`v4 ${display.variable} ${mono.variable}`}>
      <SmoothScroll />
      <V4Header />
      <section className="v4-next" aria-label="Before" data-section="05 / Lab">
        <p className="dk-kicker">Lab / chapter F</p>
        <h2>Off the field. Scroll down.</h2>
      </section>
      <ChapterField />
      <section className="v4-next" aria-label="After" data-section="07 / Lab">
        <p className="dk-kicker">Lab / end</p>
        <h2>The next chapter goes here.</h2>
      </section>
    </div>
  );
}
