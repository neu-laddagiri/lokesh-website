import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk, Source_Serif_4 } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { CoopProvider } from "@/components/coop/coop-provider";
import { RevealObserver } from "@/components/motion/reveal-observer";
import { SiteFooter } from "@/components/shell/site-footer";
import { SiteHeader } from "@/components/shell/site-header";
import { Delights } from "@/components/shell/delights";
import { ThemeProvider } from "@/components/theme-provider";
import { COOP } from "@/lib/coop";
import "./globals.css";

/** Headings, UI, figures, and numbers. Weights 500 and 700 (DESIGN.md). */
const sans = Schibsted_Grotesk({
  subsets: ["latin"],
  weight: ["500", "700"],
  display: "swap",
  variable: "--font-schibsted",
});

/** Ledes, captions, and long reading. Weight 400 and its italic. */
const serif = Source_Serif_4({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-source-serif",
});

const SITE_TITLE = "Lokesh Addagiri | Data Science and Business Administration";
const SITE_DESCRIPTION = `${COOP.incoming}. Northeastern University Data Science and Business Administration student. Projects, coursework archive, and reports.`;

export const metadata: Metadata = {
  // The bare domain redirects here, so absolute URLs (like the preview image) skip the redirect.
  metadataBase: new URL("https://www.lokeshaddagiri.com"),

  title: {
    default: SITE_TITLE,
    template: "%s | Lokesh Addagiri",
  },

  description: SITE_DESCRIPTION,

  keywords: [
    "Lokesh Addagiri",
    "Data Science",
    "Business Administration",
    "Northeastern University",
    "Co-op 2027",
    "Data Scientist",
    "Data Engineer",
    "Data Analyst",
    "Operations Analyst",
    "Business Intelligence Analyst",
    "Portfolio",
    "Analytics",
    "Statistics",
    "Data Visualization",
    "Python",
    "SQL",
    "Student Portfolio",
  ],

  authors: [{ name: "Lokesh Addagiri" }],
  creator: "Lokesh Addagiri",

  // Favicon is served automatically from src/app/favicon.ico (App Router file convention).

  // The preview image is src/app/opengraph-image.png (with its alt text beside it).
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: "/",
    siteName: "Lokesh Addagiri",
    locale: "en_US",
    type: "website",
  },

  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },

  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F7F5" },
    { media: "(prefers-color-scheme: dark)", color: "#121417" },
  ],
};

/** Marks that scripts run, so reveal states only hide content when they can undo it. */
const JS_FLAG = "document.documentElement.classList.add('js')";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${serif.variable} h-full antialiased`}
      // Next turns smooth scrolling off during route changes, so a new page
      // is captured at its top and shared elements can morph into it.
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: JS_FLAG }} />
      </head>
      <body className="flex min-h-full flex-col">
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <ThemeProvider>
          <CoopProvider>
            <SiteHeader />
            <div id="main" className="flex flex-1 flex-col">
              {children}
            </div>
            <SiteFooter />
          </CoopProvider>
          <RevealObserver />
          <Delights />
        </ThemeProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
