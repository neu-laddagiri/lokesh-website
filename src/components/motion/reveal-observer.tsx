"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const SELECTOR = "[data-reveal]:not([data-in]), [data-split]:not([data-in]), [data-mark]:not([data-in])";

/**
 * One observer for the whole site. Anything marked data-reveal or data-split
 * gets data-in when it scrolls into view, and CSS does the rest. Content is
 * only hidden while html has .js, so it is never lost if scripts fail.
 */
export function RevealObserver() {
  const pathname = usePathname();

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mark = (el: Element) => el.setAttribute("data-in", "");

    const io = reduce
      ? null
      : new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) {
                mark(entry.target);
                io?.unobserve(entry.target);
              }
            }
          },
          { rootMargin: "0px 0px -10% 0px", threshold: 0.01 },
        );

    const scan = () => {
      document.querySelectorAll(SELECTOR).forEach((el) => (io ? io.observe(el) : mark(el)));
    };

    scan();

    // Pages stream in and client components mount late; rescan at most once a frame, and only when elements came (a
    // counter writing its number adds a text node every frame).
    let queued = false;
    const mo = new MutationObserver((records) => {
      if (queued || !records.some((r) => Array.from(r.addedNodes).some((n) => n.nodeType === Node.ELEMENT_NODE))) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        scan();
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io?.disconnect();
      mo.disconnect();
    };
  }, [pathname]);

  return null;
}
