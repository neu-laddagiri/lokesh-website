import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { CoopProvider } from "@/components/coop/coop-provider";
import { RevealObserver } from "@/components/motion/reveal-observer";
import { V4Footer } from "@/components/v4/shell/v4-footer";
import { V4Header } from "@/components/v4/shell/v4-header";
import { SmoothScroll } from "@/components/v4/shell/smooth-scroll";
import { display, mono } from "@/components/v4/fonts";
import { Delights } from "@/components/shell/delights";
import { ThemeProvider } from "@/components/theme-provider";
import { HOME_SHARE } from "@/lib/home-share";
import "./globals.css";
import "./v4-tokens.css";
import "./v4-kit.css";
import "./v4-pages.css";


// The home page's words double as the defaults for any page that sets none of its own.
const SITE_TITLE = HOME_SHARE.title;
const SITE_DESCRIPTION = HOME_SHARE.description;

export const metadata: Metadata = {
  // The bare domain redirects here, so absolute URLs (like the preview image) skip the redirect.
  metadataBase: new URL("https://www.lokeshaddagiri.com"),

  title: {
    default: HOME_SHARE.tab,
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

  // Icons come from the App Router file conventions: favicon.ico, icon.svg and apple-icon.png in
  // src/app, all drawn by tools/v4/favicon/favicon.mjs (the header's yellow LA card).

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
    { media: "(prefers-color-scheme: light)", color: "#E8E6DF" },
    { media: "(prefers-color-scheme: dark)", color: "#111214" },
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
      className={`${display.variable} ${mono.variable} h-full antialiased`}
      // Next turns smooth scrolling off during route changes, so a new page
      // is captured at its top and shared elements can morph into it.
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: JS_FLAG }} />
      </head>
      <body className="v4 flex min-h-full flex-col">
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <ThemeProvider>
          <CoopProvider>
            <SmoothScroll />
            <V4Header />
            <div id="main" className="flex flex-1 flex-col">
              {children}
            </div>
            <V4Footer />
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
