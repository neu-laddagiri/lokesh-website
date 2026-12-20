"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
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

type Toast = ToastDetail & { id: number };

/**
 * Small things that reward curiosity: a note in the console, a yellow card
 * for the Konami code, and the toast tray other components use.
 */
export function Delights() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<ToastDetail>).detail;
      const id = Date.now() + Math.random();
      setToasts((list) => [...list.slice(-2), { ...detail, id }]);
      window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 3600);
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
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, transition: { duration: 0.16 } }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="pointer-events-auto flex max-w-md items-center gap-3 rounded-xl border border-rule bg-paper px-4 py-3 text-[15px] leading-snug text-ink shadow-pop"
          >
            {t.tone === "card" ? (
              <motion.span
                aria-hidden
                initial={{ rotate: -18, y: 10 }}
                animate={{ rotate: -8, y: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 14 }}
                className="block h-9 w-6 shrink-0 rounded-[3px] bg-card-yellow shadow-[0_2px_6px_rgb(0_0_0/0.25)]"
              />
            ) : null}
            <span>{t.message}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
