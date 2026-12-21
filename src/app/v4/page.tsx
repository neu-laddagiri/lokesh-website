import type { Metadata } from "next";
import { DeskHero } from "@/components/v4/hero/desk-hero";
import { display, mono } from "@/components/v4/fonts";
import { V4Header } from "@/components/v4/shell/v4-header";
import { SmoothScroll } from "@/components/v4/shell/smooth-scroll";
import { V4Footer } from "@/components/v4/shell/v4-footer";
import { ChapterMove } from "@/components/v4/chapters/move/chapter-move";
import "./v4.css";

export const metadata: Metadata = {
  title: "Lokesh Addagiri (v4 preview)",
  robots: { index: false, follow: false },
};

export default function V4Preview() {
  return (
    <div className={`v4 ${display.variable} ${mono.variable}`}>
      <SmoothScroll />
      <V4Header />
      <DeskHero />
      <section className="v4-next" aria-label="Next" data-section="01 / The call">
        <p className="dk-kicker">Chapter 01 / The call</p>
        <h2>Coming next: each object opens its own scene.</h2>
      </section>
      <ChapterMove />
      <V4Footer />
    </div>
  );
}
