import type { Metadata } from "next";
import { DeskHero } from "@/components/v4/hero/desk-hero";
import { display, mono } from "@/components/v4/fonts";
import { V4Header } from "@/components/v4/shell/v4-header";
import { SmoothScroll } from "@/components/v4/shell/smooth-scroll";
import { V4Footer } from "@/components/v4/shell/v4-footer";
import { ChapterMove } from "@/components/v4/chapters/move/chapter-move";
import { ChapterIndex } from "@/components/v4/chapters/index-box/chapter-index";
import { ChapterDeck } from "@/components/v4/chapters/deck/chapter-deck";
import { ChapterFunnel } from "@/components/v4/chapters/funnel/chapter-funnel";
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
      {/* Chapters land here in reading order as they are built. */}
      <ChapterDeck />
      <ChapterFunnel />
      <ChapterIndex />
      <ChapterMove />
      <V4Footer />
    </div>
  );
}
