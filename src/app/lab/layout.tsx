import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk, Source_Serif_4 } from "next/font/google";
import "./lab.css";

/**
 * Lab layout: a sandbox for the remodel directions. It does not use the
 * site's nav or footer, and its tokens live in lab.css under .lab, so the
 * existing pages are untouched. If this route ever ships by accident, it is
 * not indexed.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F7F5" },
    { media: "(prefers-color-scheme: dark)", color: "#121417" },
  ],
};

/** Headings, figures, and UI. Weights 500 and 700, per the spec. */
const sans = Schibsted_Grotesk({
  subsets: ["latin"],
  weight: ["500", "700"],
  display: "swap",
  variable: "--font-schibsted",
});

/**
 * Long reading: the lede, captions, and prose. Weight 400 and its italic only.
 * next/font cannot request the opsz axis at a fixed weight, and the full
 * variable file costs far more bytes, so optical sizing is left out.
 */
const serif = Source_Serif_4({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-source-serif",
});

export default function LabLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className={`lab ${sans.variable} ${serif.variable}`}>{children}</div>;
}
