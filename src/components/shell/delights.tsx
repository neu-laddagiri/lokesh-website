"use client";

import { useEffect, useState } from "react";
import "./delights.css";
import { EMAIL } from "@/lib/site-facts";
import { PROFILE_LINKS } from "@/lib/profile-links";
import type { ToastDetail } from "./toast";

const KONAMI = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "b",
  "a",
];

type Toast = ToastDetail & { id: number; leaving?: boolean };

/**
 * Small things that reward curiosity: a note in the console, a yellow card
 * for the Konami code, and the toast tray other components use. The toasts
 * move with CSS (delights.css), so this, on every page, loads no animation
 * library.
 */
export function Delights() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<ToastDetail>).detail;
      const id = Date.now() + Math.random();
      setToasts((list) => [...list.slice(-2), { ...detail, id }]);
      // Out after 3.6 s: it fades for 160 ms, then goes.
      window.setTimeout(() => setToasts((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t))), 3600);
      window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 3760);
    };
    window.addEventListener("site:toast", onToast);
    return () => window.removeEventListener("site:toast", onToast);
  }, []);

  useEffect(() => {
    if (sessionStorage.getItem("console-hello")) return;
    sessionStorage.setItem("console-hello", "1");
    console.log(
      "%cHi, you opened the console.%c\nThat makes you my kind of reader. The numbers on this site come from typed data files, and every figure has a text version.\nResume: https://www.lokeshaddagiri.com" +
        PROFILE_LINKS.resume +
        "\nEmail: " +
        EMAIL,
      "font: 700 16px system-ui; color: #C8102E",
      "font: 500 13px system-ui",
    );
  }, []);

  useEffect(() => {
    let step = 0;
    const onKey = (event: KeyboardEvent) => {
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      step = key === KONAMI[step] ? step + 1 : key === KONAMI[0] ? 1 : 0;
      if (step === KONAMI.length) {
        step = 0;
        window.dispatchEvent(
          new CustomEvent<ToastDetail>("site:toast", {
            detail: { message: "Caution for the Konami code. Six years of refereeing taught me to notice.", tone: "card" },
          }),
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[150] flex flex-col items-center gap-2 px-4"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          data-leaving={t.leaving || undefined}
          className="delight-toast pointer-events-auto flex max-w-md items-center gap-3 rounded-xl border border-rule bg-paper px-4 py-3 text-[15px] leading-snug text-ink shadow-pop"
        >
          {t.tone === "card" ? (
            <span
              aria-hidden
              className="delight-card block h-9 w-6 shrink-0 rounded-[3px] bg-card-yellow shadow-[0_2px_6px_rgb(0_0_0/0.25)]"
            />
          ) : null}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
