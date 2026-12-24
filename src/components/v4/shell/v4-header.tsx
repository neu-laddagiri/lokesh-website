"use client";

import dynamic from "next/dynamic";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import { hasTracks, pagePlace } from "@/components/v5/kit/play-once";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { PROFILE_LINKS } from "@/lib/profile-links";
import "./v4-shell.css";

const CommandPalette = guarded(dynamic(() => import("@/components/shell/command-palette"), { ssr: false }));

type NavItem = { label: string; href: string; file?: boolean; match?: (p: string) => boolean };

const NAV: readonly NavItem[] = [
  { label: "Projects", href: "/projects", match: (p) => p.startsWith("/projects") },
  { label: "Courses", href: "/coursework", match: (p) => p.startsWith("/coursework") },
  { label: "Consulting", href: "/fbc", match: (p) => p.startsWith("/fbc") },
  { label: "Greece", href: "/greece-2026", match: (p) => p.startsWith("/greece-2026") },
  { label: "Resume", href: PROFILE_LINKS.resume, file: true },
];

const noop = () => () => {};
const clock = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });

/**
 * Which [data-section] sits in the middle band of the viewport. The header
 * outlives page changes, so the sections are found again on every route, and a
 * label only counts on the route it was read on.
 */
function useSectionLabel(pathname: string) {
  const [hit, setHit] = useState<{ path: string; label: string | null } | null>(null);
  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-section]"));
    if (!sections.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setHit({ path: pathname, label: top.target.getAttribute("data-section") });
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [pathname]);
  return hit && hit.path === pathname ? hit.label : null;
}

function useBostonTime() {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setNow(clock.format(new Date()));
    tick();
    const id = window.setInterval(tick, 15_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

/** The theme switch: a little rocker. Dark turns the desk lamp on. */
function LampSwitch() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const isDark = mounted && resolvedTheme === "dark";

  const toggle = (event: React.MouseEvent<HTMLButtonElement>) => {
    const next = isDark ? "light" : "dark";
    const root = document.documentElement;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (typeof document.startViewTransition !== "function" || reduce) {
      setTheme(next);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add("theme-wipe");
    const t = document.startViewTransition(() => {
      root.classList.remove("light", "dark");
      root.classList.add(next);
      root.style.colorScheme = next;
      flushSync(() => setTheme(next));
    });
    t.ready
      .then(() =>
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 700, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" },
        ),
      )
      .catch(() => {});
    t.finished.finally(() => root.classList.remove("theme-wipe"));
  };

  return (
    <button
      type="button"
      className="v4h-lamp"
      data-on={isDark}
      onClick={toggle}
      disabled={!mounted}
      aria-label={isDark ? "Lamp: turn the lights on (light theme)" : "Day: turn the lights off (dark theme)"}
      title={isDark ? "Lights on" : "Lights off"}
    >
      <span className="v4h-lamp__track" aria-hidden="true">
        <span className="v4h-lamp__knob" />
      </span>
      <span className="v4h-lamp__label" aria-hidden="true">
        {isDark ? "Lamp" : "Day"}
      </span>
    </button>
  );
}

export function V4Header() {
  const pathname = usePathname();
  const section = useSectionLabel(pathname);
  const now = useBostonTime();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteLoaded, setPaletteLoaded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [tab, setTab] = useState<{ left: number; width: number } | null>(null);
  const navRef = useRef<HTMLUListElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const active = NAV.find((n) => n.match?.(pathname))?.label ?? null;

  // Ctrl or Cmd + K, or "/", opens search; Escape closes the menu.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t?.tagName ?? "");
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setPaletteLoaded(true);
        setPaletteOpen((o) => !o);
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        setPaletteLoaded(true);
        setPaletteOpen(true);
      } else if (e.key === "Escape") setMenuOpen(false);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  // Scroll state for the bar's backdrop, and the progress line where CSS can't
  // drive it from the scroll itself. Writing the line's value on <html> every
  // frame restyled the whole page and forced a layout per frame; it now lives on
  // the line, and the backdrop attribute only changes when it flips.
  useEffect(() => {
    const root = document.documentElement;
    const scripted = !CSS.supports("animation-timeline: scroll()");
    let raf = 0;
    let scrolled: boolean | null = null;
    const read = () => {
      raf = 0;
      // Tracks give back the scroll they have used (play-once.ts): the line counts it, so it never jumps back.
      const place = hasTracks() ? pagePlace() : null;
      const now = (place?.y ?? scrollY) > 24;
      if (now !== scrolled) {
        scrolled = now;
        root.toggleAttribute("data-v4-scrolled", now);
      }
      const line = progressRef.current;
      if ((scripted || place) && line) {
        const max = place?.all ?? root.scrollHeight - innerHeight;
        line.style.setProperty("--v4-progress", String(max > 0 ? (place?.y ?? scrollY) / max : 0));
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  const moveTab = (el: HTMLElement | null) => {
    const list = navRef.current;
    if (!el || !list) return setTab(null);
    const a = el.getBoundingClientRect();
    const b = list.getBoundingClientRect();
    setTab({ left: a.left - b.left, width: a.width });
  };

  return (
    <>
      <header className="v4h" data-menu={menuOpen}>
        <div className="v4h__bar">
          <div className="v4h__left">
            <Link href="/" className="v4h__mark">
              <span className="v4h__card" aria-hidden="true">
                <span className="v4h__card-face">LA</span>
                <span className="v4h__card-back" />
              </span>
              <span className="v4h__name">Lokesh Addagiri</span>
              <span className="sr-only"> (home)</span>
            </Link>
            <span className="v4h__section" aria-live="polite">
              <span key={section ?? "none"} className="v4h__section-roll">
                {section ?? ""}
              </span>
            </span>
          </div>

          <nav aria-label="Main" className="v4h__nav">
            <ul
              ref={navRef}
              onPointerLeave={() => setTab(null)}
              // Focus leaving the nav lets the tab go, as the pointer leaving does.
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setTab(null);
              }}
            >
              {tab && <li className="v4h__tab" aria-hidden="true" style={{ left: tab.left, width: tab.width }} />}
              {NAV.map((n) => (
                <li key={n.label}>
                  {n.file ? (
                    <a
                      href={n.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onPointerEnter={(e) => moveTab(e.currentTarget)}
                      onFocus={(e) => moveTab(e.currentTarget)}
                    >
                      {n.label}
                      <span aria-hidden="true"> ↗</span>
                    </a>
                  ) : (
                    <Link
                      href={n.href}
                      aria-current={active === n.label ? "page" : undefined}
                      onPointerEnter={(e) => moveTab(e.currentTarget)}
                      onFocus={(e) => moveTab(e.currentTarget)}
                    >
                      {n.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>

          <div className="v4h__right">
            <button
              type="button"
              className="v4h__search"
              onClick={() => {
                setPaletteLoaded(true);
                setPaletteOpen(true);
              }}
              aria-label="Search the site"
            >
              <span aria-hidden="true">⌕</span>
              <kbd>/</kbd>
            </button>
            <span className="v4h__clock">
              <span className="v4h__dot" aria-hidden="true" />
              <span aria-hidden="true">{now ? `${now} BOS` : "BOSTON"}</span>
              <span className="sr-only">{now ? `${now} in Boston` : "Boston, Eastern Time"}</span>
            </span>
            <LampSwitch />
            <button
              type="button"
              className="v4h__menu"
              aria-expanded={menuOpen}
              aria-controls="v4h-sheet"
              onClick={() => setMenuOpen((o) => !o)}
            >
              {menuOpen ? "Close" : "Menu"}
            </button>
          </div>
        </div>
        <div ref={progressRef} className="v4h__progress" aria-hidden="true" />
      </header>

      <div id="v4h-sheet" className="v4h-sheet" data-open={menuOpen} hidden={!menuOpen}>
        <ul>
          {NAV.map((n, i) => (
            <li key={n.label} style={{ "--i": i } as React.CSSProperties}>
              {n.file ? (
                <a href={n.href} target="_blank" rel="noopener noreferrer">
                  <span className="v4h-sheet__num">0{i + 1}</span> {n.label}
                </a>
              ) : (
                <Link href={n.href} onClick={() => setMenuOpen(false)}>
                  <span className="v4h-sheet__num">0{i + 1}</span> {n.label}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </div>

      {paletteLoaded ? <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} /> : null}
    </>
  );
}
