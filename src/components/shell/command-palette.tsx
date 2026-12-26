"use client";

import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useCoop } from "@/components/coop/coop-provider";
import { Lens } from "@/components/v4/shell/lens";
import { nearestQuery, searchItems, withItems, type SearchItem } from "@/lib/search-index";
import { EMAIL } from "@/lib/site-facts";
import { takeStep, useBackCloses } from "./back-closes";
import { crumble } from "./crumble";
import { holdPage, lockScroll } from "./layer";
import type { Point } from "./search-button";
import { toggleSkim } from "./skim";
import { copyEmail } from "./toast";

type CommandPaletteProps = {
  open: boolean;
  /** The button it was opened from, or null when a key opened it. */
  from: Point | null;
  onClose: () => void;
};

const GROUP_ORDER = ["Pages", "Projects", "Courses", "Documents", "Elsewhere", "Actions"] as const;

/** Every project with its page (/api/search-projects), fetched once, the first time the palette opens. */
let projectsOnce: Promise<SearchItem[]> | null = null;
function loadProjects() {
  projectsOnce ??= fetch("/api/search-projects")
    .then((r) => {
      if (!r.ok) throw new Error(`${r.status}`);
      return r.json() as Promise<SearchItem[]>;
    })
    .catch(() => {
      // Asked for again the next time the palette opens.
      projectsOnce = null;
      return [];
    });
  return projectsOnce;
}

/**
 * Ctrl or Cmd + K: jump to any page, project, course, or document.
 * Built on <dialog>, so focus stays inside and Escape closes it. Loaded on
 * first use, so it costs nothing until someone asks for it.
 */
/** Opened by a click, the panel grows out of that button. From the keyboard it is just there: no waiting on a shortcut. */
function growFrom(dialog: HTMLDialogElement, from: Point | null) {
  dialog.toggleAttribute("data-keyed", !from);
  const panel = dialog.querySelector<HTMLElement>(".palette__panel");
  if (!from || !panel) return;
  const r = panel.getBoundingClientRect();
  panel.style.transformOrigin = `${Math.round(from.x - r.left)}px ${Math.round(from.y - r.top)}px`;
}

/** "No": the words shake where they stand, and the line under them turns red for that long. */
function shake(input: HTMLInputElement) {
  const row = input.parentElement!;
  row.dataset.no = "";
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const x = still ? [0, 0] : [0, -9, 8, -6, 5, -3, 0];
  input.animate(x.map((n) => ({ transform: `translateX(${n}px)` })), { duration: 420, easing: "ease-out" }).onfinish = () => {
    delete row.dataset.no;
  };
}

export default function CommandPalette({ open, from, onClose }: CommandPaletteProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const { playIntro } = useCoop();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  // Loaded in the browser only, so the window can be asked. The long hint is cut off beside a phone's Close button.
  const [narrow] = useState(() => window.matchMedia("(max-width: 640px)").matches);

  const [more, setMore] = useState<SearchItem[]>([]);
  useEffect(() => {
    if (!open) return;
    let live = true;
    void loadProjects().then((items) => live && setMore(items));
    return () => {
      live = false;
    };
  }, [open]);
  const items = useMemo(() => withItems(more), [more]);
  // A misspelled query shows what the nearest right one finds.
  const [results, near] = useMemo(() => {
    const found = searchItems(query, items);
    const better = found.length ? null : nearestQuery(query, items);
    return [better ? searchItems(better, items) : found, better] as const;
  }, [query, items]);
  const grouped = useMemo(() => {
    const order: SearchItem[] = [];
    // Once there is a query, the group with the best match comes first, so Enter opens that match.
    const groups = query.trim() ? [...new Set(results.map((r) => r.group))] : GROUP_ORDER;
    for (const g of groups) for (const r of results) if (r.group === g) order.push(r);
    return order;
  }, [results, query]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      growFrom(dialog, from);
      setQuery("");
      setActive(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, from]);

  // The wheel and a finger scroll the results, not the page behind them.
  useEffect(() => {
    if (!open || !dialogRef.current) return;
    const dialog = dialogRef.current;
    const letGo = holdPage(dialog);
    const unlock = lockScroll();
    // What a phone's keyboard leaves free, so the last results don't end up under it.
    const view = window.visualViewport;
    const fit = () => dialog.style.setProperty("--free", `${Math.round(view?.height ?? innerHeight)}px`);
    fit();
    view?.addEventListener("resize", fit);
    return () => {
      view?.removeEventListener("resize", fit);
      letGo();
      unlock();
    };
  }, [open]);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [active]);

  useBackCloses(open, onClose);
  /** The page found takes the search's step in the history. */
  const go = (href: string) => {
    if (takeStep()) router.replace(href);
    else router.push(href);
  };

  const run = (item: SearchItem | undefined) => {
    if (!item) return;
    onClose();
    if (item.action === "copy-email") {
      void copyEmail(EMAIL);
      return;
    }
    if (item.action === "toggle-theme") {
      setTheme(resolvedTheme === "dark" ? "light" : "dark");
      return;
    }
    if (item.action === "toggle-skim") {
      if (window.location.pathname === "/") toggleSkim();
      else go("/?skim=1");
      return;
    }
    if (item.action === "play-coop-intro") {
      // Elsewhere, the home page's play button reads ?intro=1 on arrival and starts it.
      if (window.location.pathname === "/") playIntro();
      else go("/?intro=1");
      return;
    }
    if (!item.href) return;
    if (item.external || item.href.endsWith(".pdf")) {
      if (item.href.startsWith("mailto:")) window.location.href = item.href;
      else window.open(item.href, "_blank", "noopener,noreferrer");
      return;
    }
    if (item.href !== window.location.pathname) go(item.href);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => Math.min(grouped.length - 1, i + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (event.key === "Home") {
      setActive(0);
    } else if (event.key === "End") {
      setActive(grouped.length - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (grouped.length) run(grouped[active]);
      else if (inputRef.current) shake(inputRef.current);
    }
  };

  const ask = (words: string) => {
    const input = inputRef.current;
    if (!input) return;
    if (!words) crumble(input);
    setQuery(words);
    setActive(0);
    input.focus();
  };

  const count = `${grouped.length} ${grouped.length === 1 ? "result" : "results"}`;

  let lastGroup = "";

  return (
    <dialog
      ref={dialogRef}
      className="palette"
      aria-label="Search the site"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <div className="palette__panel">
        <div className="palette__search">
          <Lens size={20} className="palette__icon" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded={grouped.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={grouped[active] ? `${listId}-${active}` : undefined}
            aria-label="Search projects, courses, documents"
            placeholder={narrow ? "Name or course code" : "Search projects, courses, documents"}
            className="palette__input"
            maxLength={120}
            enterKeyHint="go"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
          />
          <kbd className="palette__esc">Esc</kbd>
          <button type="button" className="palette__close" onClick={onClose}>
            Close
          </button>
        </div>

        <p className="sr-only" role="status">
          {!query ? "" : near ? `${count} for ${near}` : grouped.length ? count : `Nothing matches ${query}`}
        </p>
        {grouped.length === 0 ? (
          <div className="palette__empty">
            <p>
              Nothing matches <b>{"\u201C"}{query}{"\u201D"}</b>. Try a course code like{" "}
              <button type="button" className="palette__try" onClick={() => ask("DS 3000")}>
                DS 3000
              </button>
              .
            </p>
            <button type="button" className="palette__over" onClick={() => ask("")}>
              Start over
            </button>
          </div>
        ) : null}
        <ul ref={listRef} id={listId} role="listbox" aria-label="Results" className="palette__list" hidden={grouped.length === 0}>
          {near ? (
            <li className="palette__near" role="presentation" aria-hidden="true">
              Nothing matches {"\u201C"}{query}{"\u201D"}. This is what <b>{near}</b> finds.
            </li>
          ) : null}
          {grouped.map((item, index) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            const selected = index === active;
            return (
              <li key={item.id} role="presentation">
                {header ? (
                  <div className="palette__group" aria-hidden>
                    {header}
                  </div>
                ) : null}
                <div
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={selected}
                  data-index={index}
                  onPointerMove={() => setActive(index)}
                  onClick={() => run(item)}
                  className="palette__option"
                >
                  <span className="palette__text">
                    <span className="palette__title">{item.title}</span>
                    {item.hint ? (
                      <span className="palette__hint">{item.hint}</span>
                    ) : null}
                  </span>
                  <span className="sr-only">, {item.group}</span>
                  <span className="palette__kind" aria-hidden>
                    {item.external ? (item.href?.endsWith(".pdf") ? "PDF" : "Opens") : "\u2192"}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="palette__foot">
          <span className="palette__keys">
            <kbd>{"\u2191"}</kbd> <kbd>{"\u2193"}</kbd> to move,{" "}
            <kbd>Enter</kbd> to open
          </span>
          <span aria-hidden="true">{count}</span>
        </div>
      </div>
    </dialog>
  );
}
