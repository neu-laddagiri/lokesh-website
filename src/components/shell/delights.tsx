"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

type Toast = ToastDetail & { id: number };

/** One note. It goes after 3.6 s, but not while the pointer rests on it, and then not before it could be read. */
function Note({ toast, onGone }: { toast: Toast; onGone: (id: number) => void }) {
  const [held, setHeld] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const left = useRef(3600);
  useEffect(() => {
    if (held || leaving) return;
    const start = performance.now();
    const timer = window.setTimeout(() => setLeaving(true), left.current);
    return () => {
      window.clearTimeout(timer);
      left.current = Math.max(1200, left.current - (performance.now() - start));
    };
  }, [held, leaving]);
  useEffect(() => {
    if (!leaving) return;
    // It fades for 160 ms, then goes.
    const timer = window.setTimeout(() => onGone(toast.id), 160);
    return () => window.clearTimeout(timer);
  }, [leaving, onGone, toast.id]);
  return (
    <div
      data-leaving={leaving || undefined}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      className="delight-toast pointer-events-auto flex max-w-md items-center gap-3 rounded-xl border border-rule bg-paper px-4 py-3 text-[15px] leading-snug text-ink shadow-pop"
    >
      {toast.tone === "card" ? (
        <span
          aria-hidden
          className="delight-card block h-9 w-6 shrink-0 rounded-[3px] bg-card-yellow shadow-[0_2px_6px_rgb(0_0_0/0.25)]"
        />
      ) : null}
      <span>{toast.message}</span>
    </div>
  );
}

/** Once per visit. A browser that blocks storage throws at the first look at it: there it says hello on every load. */
function firstHello() {
  try {
    if (sessionStorage.getItem("console-hello")) return false;
    sessionStorage.setItem("console-hello", "1");
  } catch {
    // Storage is blocked.
  }
  return true;
}

/**
 * Small things that reward curiosity: a note in the console, a yellow card
 * for the Konami code, and the toast tray other components use. The toasts
 * move with CSS (delights.css), so this, on every page, loads no animation
 * library.
 */
export function Delights() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const gone = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  useEffect(() => {
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<ToastDetail>).detail;
      const id = Date.now() + Math.random();
      setToasts((list) => [...list.slice(-2), { ...detail, id }]);
    };
    window.addEventListener("site:toast", onToast);
    return () => window.removeEventListener("site:toast", onToast);
  }, []);

  useEffect(() => {
    if (!firstHello()) return;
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
        <Note key={t.id} toast={t} onGone={gone} />
      ))}
    </div>
  );
}
