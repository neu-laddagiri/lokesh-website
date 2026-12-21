import type { Metadata } from "next";
import { DeskHero } from "@/components/v4/hero/desk-hero";
import { ChapterDeck } from "@/components/v4/chapters/deck/chapter-deck";
import { ChapterCall } from "@/components/v4/chapters/call/chapter-call";
import { ChapterFunnel } from "@/components/v4/chapters/funnel/chapter-funnel";
import { ChapterIndex } from "@/components/v4/chapters/index-box/chapter-index";
import { ChapterMove } from "@/components/v4/chapters/move/chapter-move";
import { COOP_SHARE } from "@/lib/coop";
import "./v4/v4.css";

/** The link in the co-op announcement post points here, so the preview is the announcement. */
export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: {
    title: COOP_SHARE.title,
    description: COOP_SHARE.description,
    url: "/",
    siteName: "Lokesh Addagiri",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: COOP_SHARE.title,
    description: COOP_SHARE.description,
  },
};

/**
 * v4 "The desk". The hero is a desk of real objects; each chapter below is a
 * new arrangement where the objects are the data. Chapters still being built
 * join this list as they land.
 */
export default function Home() {
  return (
    <>
      <DeskHero />
      <ChapterDeck />
      <ChapterCall />
      <ChapterFunnel />
      <ChapterIndex />
      <ChapterMove />
    </>
  );
}
