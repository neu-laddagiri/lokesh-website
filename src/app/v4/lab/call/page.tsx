import type { Metadata } from "next";
import { ChapterCall } from "@/components/v4/chapters/call/chapter-call";
import { display, mono } from "@/components/v4/fonts";
import "../../v4.css";
import "./lab.css";

export const metadata: Metadata = {
  title: "The call (v4 lab)",
  robots: { index: false, follow: false },
};

/** Chapter A alone, with a little desk above and below so its scroll can be tested. */
export default function CallLab() {
  return (
    <div className={`v4 ${display.variable} ${mono.variable}`}>
      <div className="cl-lab-lead">
        <p className="dk-kicker">v4 lab / Chapter A / The call / scroll down</p>
      </div>
      <ChapterCall />
      <div className="cl-lab-tail">
        <p className="dk-kicker">End of chapter</p>
      </div>
    </div>
  );
}
