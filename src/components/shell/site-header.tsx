"use client";

import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { academicSemesters } from "@/lib/coursework-archive";
import { PROFILE_LINKS } from "@/lib/profile-links";

const CommandPalette = dynamic(() => import("./command-palette"), { ssr: false });

type NavItem = { label: string; href: string; match?: (path: string) => boolean; file?: boolean };

const NAV: readonly NavItem[] = [
  { label: "Projects", href: "/projects", match: (p) => p.startsWith("/projects") },
  { label: "Courses", href: "/coursework", match: (p) => p.startsWith("/coursework") },
  { label: "Consulting", href: "/fbc", match: (p) => p.startsWith("/fbc") },
  { label: "Greece 2026", href: "/greece-2026", match: (p) => p.startsWith("/greece-2026") },
  { label: "Resume", href: PROFILE_LINKS.resume, file: true },
];

const COURSE_CODES = new Map(
  academicSemesters.flatMap((t) => t.courses.map((c) => [c.href, c.code] as const)),
);

/** What the small label beside the wordmark says on routes without sections. */
function pageLabel(path: string): string | null {
  if (path === "/") return null;
  if (COURSE_CODES.has(path)) return COURSE_CODES.get(path) ?? null;
  if (path.startsWith("/projects")) return "Projects";
  if (path.startsWith("/coursework")) return "Coursework";
  if (path.startsWith("/fbc")) return "Consulting";
  if (path.startsWith("/greece-2026")) return "Greece 2026";
  return null;
}

const noop = () => () => {};

function useIsMac() {
  return useSyncExternalStore(
    noop,
    () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent),
    () => false,
  );
}

/** Tracks which home section (data-section) is in the middle band of the viewport. */
function useSectionLabel(pathname: string) {
  // The label remembers which route it was measured on, so a stale one never shows.
  const [state, setState] = useState<{ path: string; label: string | null }>({ path: "", label: null });
  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-section]"));
    if (sections.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length > 0) {
          const top = visible.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
          setState({ path: pathname, label: top.target.getAttribute("data-section") || null });
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [pathname]);
  return state.path === pathname ? state.label : null;
}

export function SiteHeader() {
  const pathname = usePathname();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteLoaded, setPaletteLoaded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const isMac = useIsMac();
  const sectionLabel = useSectionLabel(pathname);
  const label = sectionLabel ?? pageLabel(pathname);
  const activeNav = NAV.find((n) => n.match?.(pathname))?.label ?? null;
  const pill = hovered ?? activeNav;

  // Close the phone menu on navigation.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMenuOpen(false);
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");
      if ((event.key === "k" || event.key === "K") && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setPaletteLoaded(true);
        setPaletteOpen((o) => !o);
      } else if (event.key === "/" && !typing) {
        event.preventDefault();
        setPaletteLoaded(true);
        setPaletteOpen(true);
      } else if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Fallback for engines without scroll timelines: a class and a CSS variable.
  useEffect(() => {
    if (CSS.supports("animation-timeline: scroll()")) return;
    const root = document.documentElement;
    const onScroll = () => {
      const max = root.scrollHeight - window.innerHeight;
      root.style.setProperty("--progress", String(max > 0 ? window.scrollY / max : 0));
      root.toggleAttribute("data-scrolled", window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (pathname.startsWith("/lab")) return null;

  const openPalette = () => {
    setPaletteLoaded(true);
    setPaletteOpen(true);
  };

  return (
    <>
      <header className="site-header">
        <div className="site-header__bg" aria-hidden />
        <div className="relative mx-auto flex h-16 max-w-[1200px] items-center gap-4 px-5 sm:px-8 lg:px-12">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link
              href="/"
              transitionTypes={["nav-back"]}
              className="group inline-flex items-center gap-2 text-[18px] font-bold tracking-[-0.01em] text-ink no-underline"
              aria-label="Lokesh Addagiri, home"
            >
              <span aria-hidden className="wordmark-glyph" />
              <span className="roll">
                <span>Lokesh Addagiri</span>
                <span aria-hidden>Lokesh Addagiri</span>
              </span>
            </Link>
            <span className="hidden h-5 overflow-hidden text-[15px] text-graphite md:inline-flex" aria-live="off">
              <AnimatePresence mode="popLayout" initial={false}>
                {label ? (
                  <motion.span
                    key={label}
                    initial={{ y: "100%", opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: "-100%", opacity: 0 }}
                    transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                    className="inline-flex items-center gap-3 whitespace-nowrap"
                  >
                    <span aria-hidden className="h-4 w-px bg-rule-strong" />
                    {label}
                  </motion.span>
                ) : null}
              </AnimatePresence>
            </span>
          </div>

          <nav aria-label="Primary" className="hidden lg:block">
            <LayoutGroup id="nav">
              <ul className="flex items-center gap-1" onPointerLeave={() => setHovered(null)}>
                {NAV.map((item) => {
                  const current = activeNav === item.label;
                  const inner = (
                    <>
                      {pill === item.label ? (
                        <motion.span
                          layoutId="nav-pill"
                          className="absolute inset-0 -z-10 rounded-lg bg-paper-2"
                          transition={{ type: "spring", stiffness: 420, damping: 36 }}
                        />
                      ) : null}
                      <span className="roll">
                        <span>{item.label}</span>
                        <span aria-hidden>{item.label}</span>
                      </span>
                      {current ? <span className="nav-dot" aria-hidden /> : null}
                    </>
                  );
                  const cls =
                    "relative isolate inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-[15px] no-underline transition-colors duration-150 " +
                    (current ? "text-ink" : "text-graphite hover:text-ink");
                  return (
                    <li key={item.label} onPointerEnter={() => setHovered(item.label)}>
                      {item.file ? (
                        <a href={item.href} target="_blank" rel="noopener noreferrer" className={cls}>
                          {inner}
                          <span className="sr-only"> (PDF, opens in a new tab)</span>
                        </a>
                      ) : (
                        <Link
                          href={item.href}
                          transitionTypes={["nav-forward"]}
                          aria-current={current ? "page" : undefined}
                          className={cls}
                        >
                          {inner}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </LayoutGroup>
          </nav>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={openPalette}
              onPointerEnter={() => setPaletteLoaded(true)}
              onFocus={() => setPaletteLoaded(true)}
              className="press inline-flex h-10 items-center gap-2 rounded-lg px-2.5 text-[15px] text-graphite transition-colors duration-150 hover:bg-paper-2 hover:text-ink"
              aria-label={`Search the site (${isMac ? "\u2318K" : "Ctrl K"})`}
              aria-keyshortcuts={isMac ? "Meta+K" : "Control+K"}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
                <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
                <path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
              <kbd className="hidden rounded-md border border-rule px-1.5 py-px font-sans text-[12px] sm:inline">
                {isMac ? "\u2318K" : "Ctrl K"}
              </kbd>
            </button>
            <ThemeToggle />
            <button
              type="button"
              className="press inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-paper-2 lg:hidden"
              aria-expanded={menuOpen}
              aria-controls="phone-menu"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMenuOpen((o) => !o)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
                <motion.path
                  d="M4 8h16"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  animate={menuOpen ? { rotate: 45, y: 4 } : { rotate: 0, y: 0 }}
                  style={{ originX: "12px", originY: "8px" }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                />
                <motion.path
                  d="M4 16h16"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  animate={menuOpen ? { rotate: -45, y: -4 } : { rotate: 0, y: 0 }}
                  style={{ originX: "12px", originY: "16px" }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                />
              </svg>
            </button>
          </div>
        </div>
        <div className="scroll-progress absolute inset-x-0 bottom-0 h-[2px] bg-estimate" aria-hidden />

        <AnimatePresence>
          {menuOpen ? (
            <motion.nav
              id="phone-menu"
              aria-label="Primary"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8, transition: { duration: 0.15 } }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-x-0 top-16 border-b border-rule bg-paper px-5 pt-2 pb-6 shadow-pop sm:px-8 lg:hidden"
            >
              <ul>
                {[{ label: "Home", href: "/" } as NavItem, ...NAV].map((item, i) => (
                  <motion.li
                    key={item.label}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.03 * i, duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    className="border-b border-rule last:border-0"
                  >
                    {item.file ? (
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-14 items-center justify-between text-[22px] font-bold text-ink no-underline"
                      >
                        {item.label}
                        <span className="text-[14px] font-medium text-graphite">PDF</span>
                      </a>
                    ) : (
                      <Link
                        href={item.href}
                        transitionTypes={["nav-forward"]}
                        aria-current={item.match?.(pathname) || (item.href === "/" && pathname === "/") ? "page" : undefined}
                        className="flex min-h-14 items-center text-[22px] font-bold text-ink no-underline"
                      >
                        {item.label}
                      </Link>
                    )}
                  </motion.li>
                ))}
              </ul>
            </motion.nav>
          ) : null}
        </AnimatePresence>
      </header>
      {paletteLoaded ? <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} /> : null}
    </>
  );
}
