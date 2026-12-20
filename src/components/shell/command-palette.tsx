"use client";

import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useCoop } from "@/components/coop/coop-provider";
import { searchItems, type SearchItem } from "@/lib/search-index";
import { EMAIL } from "@/lib/site-facts";
import { toggleSkim } from "./skim";
import { copyEmail } from "./toast";

type CommandPaletteProps = {
  open: boolean;
  onClose: () => void;
};

const GROUP_ORDER = ["Pages", "Projects", "Courses", "Documents", "Elsewhere", "Actions"] as const;

/**
 * Ctrl or Cmd + K: jump to any page, project, course, or document.
 * Built on <dialog>, so focus stays inside and Escape closes it. Loaded on
 * first use, so it costs nothing until someone asks for it.
 */
export default function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const { playIntro } = useCoop();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();

  const results = useMemo(() => searchItems(query), [query]);
  const grouped = useMemo(() => {
    const order: SearchItem[] = [];
    for (const g of GROUP_ORDER) for (const r of results) if (r.group === g) order.push(r);
    return order;
  }, [results]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      setQuery("");
      setActive(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [active]);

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
      else router.push("/?skim=1");
      return;
    }
    if (item.action === "play-coop-intro") {
      // Elsewhere, the home page's play button reads ?intro=1 on arrival and starts it.
      if (window.location.pathname === "/") playIntro();
      else router.push("/?intro=1");
      return;
    }
    if (!item.href) return;
    if (item.external || item.href.endsWith(".pdf")) {
      if (item.href.startsWith("mailto:")) window.location.href = item.href;
      else window.open(item.href, "_blank", "noopener,noreferrer");
      return;
    }
    router.push(item.href);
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
      run(grouped[active]);
    }
  };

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
        <div className="flex items-center gap-3 border-b border-rule px-4">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden className="shrink-0 text-graphite">
            <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
            <path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={grouped[active] ? `${listId}-${active}` : undefined}
            placeholder="Search projects, courses, documents"
            className="h-14 w-full bg-transparent text-[17px] text-ink outline-none placeholder:text-graphite focus-visible:outline-none"
          />
          <kbd className="hidden rounded border border-rule px-1.5 py-0.5 text-[12px] text-graphite sm:block">Esc</kbd>
        </div>

        <ul ref={listRef} id={listId} role="listbox" aria-label="Results" className="palette__list">
          {grouped.length === 0 ? (
            <li className="px-4 py-10 text-center text-graphite" role="presentation">
              Nothing matches {"\u201C"}{query}{"\u201D"}. Try a course code like DS 3000.
            </li>
          ) : null}
          {grouped.map((item, index) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            const selected = index === active;
            return (
              <li key={item.id} role="presentation">
                {header ? (
                  <div className="px-4 pt-3 pb-1 text-[13px] text-graphite" aria-hidden>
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
                  className={`mx-2 flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 ${
                    selected ? "bg-paper-2" : ""
                  }`}
                >
                  <span
                    aria-hidden
                    className={`h-5 w-[3px] shrink-0 rounded-full transition-colors duration-150 ${
                      selected ? "bg-estimate" : "bg-transparent"
                    }`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] text-ink">{item.title}</span>
                    {item.hint ? (
                      <span className="block truncate text-[14px] text-graphite">{item.hint}</span>
                    ) : null}
                  </span>
                  <span className="sr-only">, {item.group}</span>
                  {item.external ? (
                    <span className="shrink-0 text-[13px] text-graphite" aria-hidden>
                      {item.href?.endsWith(".pdf") ? "PDF" : "Opens"}
                    </span>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center justify-between gap-3 border-t border-rule px-4 py-2.5 text-[13px] text-graphite">
          <span>
            <kbd className="font-sans">{"\u2191"}</kbd> <kbd className="font-sans">{"\u2193"}</kbd> to move,{" "}
            <kbd className="font-sans">Enter</kbd> to open
          </span>
          <span className="tnum">{grouped.length} results</span>
        </div>
      </div>
    </dialog>
  );
}
