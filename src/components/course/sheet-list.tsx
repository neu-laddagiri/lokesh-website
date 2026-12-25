"use client";

import { useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import type { Reader, Reading } from "./reader/reader";

type Loaded = typeof import("./reader/reader");
let loading: Promise<Loaded> | null = null;
/** The reader comes with the first sheet pointed at, so that a press finds it there. */
const load = () => {
  loading ??= import("./reader/reader").catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
};
const warm = () => void load().catch(() => {});
/** A mouse on a sheet brings the PDF reader too. A finger may only be scrolling past, so there it waits for the press. */
const near = (e: PointerEvent) => (e.pointerType === "mouse" ? void load().then((loaded) => loaded.prepare()).catch(() => {}) : warm());

/** The sheets under a course's documents. A press opens the document here, at that page; with ctrl or cmd it stays a link to the PDF. */
export function SheetList({ docs, say, children }: { docs: readonly Omit<Reading, "start" | "from">[]; say: string; children: ReactNode }) {
  const [open, setOpen] = useState<{ Reader: typeof Reader; reading: Reading } | null>(null);
  const press = (e: MouseEvent<HTMLUListElement>) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>("a[data-page]");
    const doc = docs.find((d) => d.href === link?.dataset.doc);
    const from = link?.querySelector("img");
    if (!link || !doc || !from || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    load().then(
      (loaded) => setOpen({ Reader: loaded.Reader, reading: { ...doc, start: Number(link.dataset.page), from } }),
      () => location.assign(link.href),
    );
  };
  return (
    <>
      <p className="crs-sheets-say">{say}</p>
      <ul className="crs-sheets" onClick={press} onPointerOver={near} onFocus={warm}>
        {children}
      </ul>
      {open ? <open.Reader reading={open.reading} onClosed={() => setOpen(null)} /> : null}
    </>
  );
}
