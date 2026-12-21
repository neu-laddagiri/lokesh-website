import type { Metadata } from "next";
import { display, mono } from "@/components/v4/fonts";
import { V4Header } from "@/components/v4/shell/v4-header";
import { SmoothScroll } from "@/components/v4/shell/smooth-scroll";
import { ChapterBadge } from "@/components/v4/chapters/badge/chapter-badge";
import "../../v4.css";

export const metadata: Metadata = {
  title: "The badge (v4 lab)",
  robots: { index: false, follow: false },
};

/** Chapter 05 on its own, inside the v4 shell, with room to scroll in and out of it. */
export default function BadgeLab() {
  return (
    <div className={`v4 ${display.variable} ${mono.variable}`}>
      <SmoothScroll />
      <V4Header />
      <section className="bdg-lab-lead" aria-label="Lab note">
        <p>
          v4 lab / chapter 05
          <strong>The badge</strong>
          Scroll down
        </p>
      </section>
      <ChapterBadge />
      <section className="bdg-lab-tail" aria-label="End of lab">
        <p>
          End of chapter 05
          <strong>Next: off the field</strong>
        </p>
      </section>
    </div>
  );
}
