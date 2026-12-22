import type { Metadata } from "next";
import { LogForm } from "./log-form";
import "./log.css";

/**
 * /log: the owner's page for logging the day's Krillion dive. Not linked from
 * the site, kept out of the sitemap and search, and marked noindex.
 */
export const metadata: Metadata = {
  title: "Log a Krillion dive",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
};

export default function LogPage() {
  return (
    <main className="klog">
      <div className="klog-sheet">
        <p className="dk-kicker">
          <span className="dk-dot" aria-hidden="true" />
          Owner only
        </p>
        <h1 className="klog-title">Log a dive</h1>
        <p className="klog-lede">
          After the day&apos;s Krillion, tap Share and paste the text here, or just type your points. The laptop on the
          home page shows the newest dive.
        </p>
        <LogForm />
      </div>
    </main>
  );
}
