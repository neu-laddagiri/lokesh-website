import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { DeskHero } from "@/components/v4/hero/desk-hero";
import { ChapterLaptop } from "@/components/v5/laptop/chapter-laptop";
import { ChapterIndex } from "@/components/v4/chapters/index-box/chapter-index";
import { ChapterField } from "@/components/v4/chapters/field/chapter-field";
import { ChapterWork } from "@/components/v4/chapters/badge/chapter-work";
import { ChapterMove } from "@/components/v4/chapters/move/chapter-move";
import { HOME_SHARE } from "@/lib/home-share";
import { personData } from "@/lib/structured-data";
import "./v4/v4.css";

/**
 * The page is built once per deploy, so this is when the live version went out. LinkedIn reads it as
 * the publish date of a shared link (it shows "No publication date found" without one).
 */
const PUBLISHED = new Date().toISOString();

/** What a search result or a shared link says: the work first, then the co-op and the search. */
export const metadata: Metadata = {
  title: { absolute: HOME_SHARE.tab },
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
  // The page's one main landmark; it lays its chapters out as #main does, so nothing moves.
  return (
    <main className="home-main flex flex-1 flex-col">
      <DeskHero />
      <ChapterLaptop />
      <ChapterWork />
      <ChapterIndex />
      <ChapterField />
      <ChapterMove />
      <JsonLd data={personData()} />
    </main>
  );
}
