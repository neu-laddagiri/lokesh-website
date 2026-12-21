import type { Metadata } from "next";
import { DeskHero } from "@/components/v4/hero/desk-hero";
import { ChapterDeck } from "@/components/v4/chapters/deck/chapter-deck";
import { ChapterCall } from "@/components/v4/chapters/call/chapter-call";
import { ChapterFunnel } from "@/components/v4/chapters/funnel/chapter-funnel";
import { ChapterIndex } from "@/components/v4/chapters/index-box/chapter-index";
import { ChapterField } from "@/components/v4/chapters/field/chapter-field";
import { ChapterBadge } from "@/components/v4/chapters/badge/chapter-badge";
import { ChapterMove } from "@/components/v4/chapters/move/chapter-move";
import { HOME_SHARE } from "@/lib/home-share";
import "./v4/v4.css";

/**
 * The page is built once per deploy, so this is when the live version went out. LinkedIn reads it as
 * the publish date of a shared link (it shows "No publication date found" without one).
 */
const PUBLISHED = new Date().toISOString();

/** What a search result or a shared link says: the work first, then the co-op and the search. */
export const metadata: Metadata = {
  alternates: { canonical: "/" },
  other: { publish_date: PUBLISHED },
  openGraph: {
    title: HOME_SHARE.title,
    description: HOME_SHARE.description,
    url: "/",
    siteName: "Lokesh Addagiri",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_SHARE.title,
    description: HOME_SHARE.description,
  },
};

/**
 * v4 "The desk". The hero is a desk of real objects; each chapter below is a
 * new arrangement where the objects are the data. Their FIG numbers and
 * section labels come from components/v4/chapters/order.ts, in this order.
 */
export default function Home() {
  return (
    <>
      <DeskHero />
      <ChapterDeck />
      <ChapterCall />
      <ChapterFunnel />
      <ChapterBadge />
      <ChapterIndex />
      <ChapterField />
      <ChapterMove />
    </>
  );
}
