"use client";

import dynamic from "next/dynamic";
import { afterStep, takeStep, useBackCloses } from "@/components/shell/back-closes";
import { covers, letClicksThrough } from "@/components/shell/click-through";
import { holdPage } from "@/components/shell/layer";
import { clickedAt, type Point } from "@/components/shell/search-button";
import { SOCIAL } from "@/components/shell/social-marks";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import { MorphText } from "@/components/v5/kit/morph-text";
import { hasTracks, pagePlace } from "@/components/v5/kit/play-once";
import { RollNumber } from "@/components/v5/kit/roll-number";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { PROFILE_LINKS } from "@/lib/profile-links";
import { Lens } from "./lens";
import { Swap } from "./swap";
import { Arrow } from "@/components/v4/shell/arrow";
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
  /** It has been thrown: from then on the knob stretches on its way over. */
  const [thrown, setThrown] = useState(false);

  const toggle = (event: React.MouseEvent<HTMLButtonElement>) => {
    const next = isDark ? "light" : "dark";
    setThrown(true);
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
    const t = covers(
      document.startViewTransition(() => {
        root.classList.remove("light", "dark");
        root.classList.add(next);
        root.style.colorScheme = next;
        flushSync(() => setTheme(next));
      }),
    );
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
      data-thrown={thrown || undefined}
      onClick={toggle}
      disabled={!mounted}
      aria-label={isDark ? "Lamp: turn the lights on (light theme)" : "Day: turn the lights off (dark theme)"}
      title={isDark ? "Lights on" : "Lights off"}
    >
      <span className="v4h-lamp__track" aria-hidden="true">
        <span className="v4h-lamp__knob" />
      </span>
      <span className="v4h-lamp__label" aria-hidden="true">
        <Swap fit on={isDark} a="Day" b="Lamp" />
      </span>
    </button>
  );
}

export function V4Header() {
  const pathname = usePathname();
  const section = useSectionLabel(pathname);
  const now = useBostonTime();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteFrom, setPaletteFrom] = useState<Point | null>(null);
  const [paletteLoaded, setPaletteLoaded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPath, setMenuPath] = useState(pathname);
  const [tab, setTab] = useState<{ left: number; right: number } | null>(null);
  const navRef = useRef<HTMLUListElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const active = NAV.find((n) => n.match?.(pathname))?.label ?? null;

  // Another page closes the menu, however one gets there: a link in it, the name card, or Back.
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setMenuOpen(false);
  }

  const openSearch = (e: React.MouseEvent<HTMLElement>) => {
    setPaletteLoaded(true);
    setPaletteFrom(clickedAt(e));
    setPaletteOpen(true);
  };

  // The page behind the open menu stays where it is.
  useEffect(() => {
    if (!menuOpen || !barRef.current || !sheetRef.current) return;
    const letGo = [holdPage(barRef.current), holdPage(sheetRef.current)];
    return () => letGo.forEach((f) => f());
  }, [menuOpen]);

  /** Tabbing on from the menu's last link goes to the page, so the menu gets out of its way. */
  const leaveMenu = (e: React.FocusEvent) => {
    const to = e.relatedTarget as Node | null;
    if (menuOpen && to && !barRef.current?.contains(to) && !sheetRef.current?.contains(to)) setMenuOpen(false);
  };

  /** The focus goes back to the button when it was in the menu. */
  const closeMenu = () => {
    if (sheetRef.current?.contains(document.activeElement)) menuRef.current?.focus();
    setMenuOpen(false);
  };
  useBackCloses(menuOpen, closeMenu);

  /** A link pressed in the open menu: its page takes the menu's step in the history. To this same page: back to its top. */
  const followLink = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!menuOpen) return;
    setMenuOpen(false);
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (href !== pathname) takeStep();
    else {
      e.preventDefault();
      afterStep(() => scrollTo({ top: 0 }));
    }
  };

  // Ctrl or Cmd + K, or "/", opens search, as a page's own search button does; Escape closes the menu.
  useEffect(() => {
    const onSearch = (e?: Event) => {
      setPaletteLoaded(true);
      setPaletteFrom((e as CustomEvent<Point | null> | undefined)?.detail ?? null);
      setPaletteOpen(true);
    };
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t?.tagName ?? "");
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setPaletteLoaded(true);
        setPaletteFrom(null);
        setPaletteOpen((o) => !o);
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        onSearch();
      } else if (e.key === "Escape") {
        if (sheetRef.current?.contains(document.activeElement)) menuRef.current?.focus();
        setMenuOpen(false);
      }
    };
    addEventListener("keydown", onKey);
    addEventListener("site:search", onSearch);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("site:search", onSearch);
    };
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
    setTab({ left: a.left - b.left, right: b.right - a.right });
  };

  useEffect(() => letClicksThrough(), []);

  return (
    <>
      <header ref={barRef} className="v4h" data-home={pathname === "/" || undefined} data-menu={menuOpen} onBlur={leaveMenu}>
        <div className="v4h__bar">
          <div className="v4h__left">
            <Link href="/" className="v4h__mark" replace={menuOpen} onClick={(e) => followLink(e, "/")}>
              <span className="v4h__card" aria-hidden="true">
                <span className="v4h__card-face">LA</span>
                <span className="v4h__card-back" />
              </span>
              <span className="v4h__name">Lokesh Addagiri</span>
              <span className="sr-only"> (home)</span>
            </Link>
            <span className="v4h__section" aria-hidden="true">
              <MorphText text={section ?? ""} />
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
              {tab && <li className="v4h__tab" aria-hidden="true" style={{ clipPath: `inset(0 ${tab.right}px 0 ${tab.left}px round 6px)` }} />}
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
                      {n.label} <Arrow to="out" />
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
            <button type="button" className="v4h__search" onClick={openSearch} aria-label="Search the site">
              <Lens size={16} />
              <kbd>/</kbd>
            </button>
            <span className="v4h__clock">
              {now ? (
                <>
                  <RollNumber value={now.replace(/\s/g, "\u00a0")} /> in Boston
                </>
              ) : (
                "Boston"
              )}
            </span>
            <LampSwitch />
            <button
              ref={menuRef}
              type="button"
              className="v4h__menu"
              aria-expanded={menuOpen}
              aria-controls="v4h-sheet"
              onClick={(e) => {
                // The sheet grows out of this button, and goes back into it.
                const b = e.currentTarget.getBoundingClientRect();
                const from = `inset(${b.top}px calc(100% - ${b.right}px) calc(100% - ${b.bottom}px) ${b.left}px round 4px)`;
                sheetRef.current?.style.setProperty("--from", from);
                // Search comes along, so it opens at once from the menu.
                setPaletteLoaded(true);
                setMenuOpen((o) => !o);
              }}
            >
              <Swap on={menuOpen} a="Menu" b="Close" />
            </button>
          </div>
        </div>
        <div ref={progressRef} className="v4h__progress" aria-hidden="true" />
      </header>

      <div className="v4h-shade" hidden={!menuOpen} aria-hidden="true" />
      <nav ref={sheetRef} id="v4h-sheet" className="v4h-sheet" aria-label="Menu" hidden={!menuOpen} onBlur={leaveMenu}>
        <ul>
          {NAV.map((n, i) => (
            <li key={n.label} style={{ "--i": i } as React.CSSProperties}>
              {n.file ? (
                <a href={n.href} target="_blank" rel="noopener noreferrer">
                  {n.label}
                </a>
              ) : (
                <Link href={n.href} aria-current={active === n.label ? "page" : undefined} replace={menuOpen} onClick={(e) => followLink(e, n.href)}>
                  {n.label}
                </Link>
              )}
            </li>
          ))}
        </ul>
        <div className="v4h-sheet__more" style={{ "--i": NAV.length } as React.CSSProperties}>
          <button
            type="button"
            className="v4h-sheet__search"
            onClick={(e) => {
              openSearch(e);
              // Closing search gives the focus back to where it was: a button that is still there then.
              menuRef.current?.focus();
              setMenuOpen(false);
            }}
          >
            <Lens size={20} />
            Search projects, courses, documents
          </button>
          <span className="dk-social">
            {SOCIAL.map(({ id, label, href, Mark }) => (
              <a key={id} className="dk-btn dk-btn--mark" href={href} target="_blank" rel="noopener noreferrer">
                <Mark size={19} />
                <span className="sr-only">{label}</span>
              </a>
            ))}
          </span>
        </div>
      </nav>

      {paletteLoaded ? <CommandPalette open={paletteOpen} from={paletteFrom} onClose={() => setPaletteOpen(false)} /> : null}
    </>
  );
}
