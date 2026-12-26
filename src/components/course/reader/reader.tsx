"use client";

import { useEffect, useRef, useState } from "react";
import { useBackCloses } from "@/components/shell/back-closes";
import { holdPage, lockScroll } from "@/components/shell/layer";
import { Cross, Swap } from "@/components/v4/shell/swap";
import { RollNumber } from "@/components/v5/kit/roll-number";
import type { DocPage } from "../doc-pages";
import { mountBook, type Book, type View } from "./book";
import { openDoc, prepare, type Doc } from "./pages";
import "./reader.css";

export { prepare };

/** A document taken off the desk: its file, the page to open it at, and the picture that was pressed. */
export type Reading = { href: string; title: string; pages: number; sheets: readonly DocPage[]; start: number; from: HTMLElement };
type Told = { view: (view: View) => void; words: (text: string) => void; failed: () => void; closed: () => void };
type Open = { book: Book; close: () => void; end: () => void };

const OUT = "cubic-bezier(0.22, 1, 0.36, 1)";

/** Puts the document on the reading desk: the pressed picture grows into its page, and goes back to its place at the end. */
function present(dialog: HTMLDialogElement, { href, sheets, pages, start, from }: Reading, told: Told): Open {
  const part = (name: string) => dialog.querySelector<HTMLElement>(`.rdr-${name}`)!;
  dialog.showModal();
  const unlock = lockScroll();
  const letGo = holdPage(dialog);
  const sheet = sheets.find((s) => s.n === start) ?? sheets[0];
  const flat = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let doc: Doc | null = null;
  let now: number[] = [start];
  let zoomed = false;
  let over = false;
  const read = () => {
    const pagesNow = now;
    if (!doc) return;
    Promise.all(pagesNow.map(doc.text)).then(
      (texts) => !over && now === pagesNow && told.words(texts.join("\n\n")),
      () => {},
    );
  };
  const book = mountBook(
    { stage: part("stage"), gap: part("gap"), room: part("room"), book: part("book"), left: part("left"), right: part("right"), curl: part("curl") as HTMLCanvasElement },
    {
      count: pages,
      ratio: sheet.h / sheet.w,
      start,
      picture: (n) => sheets.find((s) => s.n === n)?.src,
      told: (view) => {
        now = view.pages;
        zoomed = view.zoomed;
        told.view(view);
        read();
      },
    },
  );
  openDoc(href).then(
    (opened) => {
      if (over) return opened.close();
      doc = opened;
      book.give(opened);
      read();
    },
    () => !over && told.failed(),
  );

  /** The way between a picture in the list and its page here. */
  const way = (picture: HTMLElement, n: number): Keyframe[] | null => {
    const page = book.place(n), small = picture.getBoundingClientRect();
    if (!page || !small.width || small.bottom < 0 || small.top > innerHeight) return null;
    const spine = part("book").getBoundingClientRect();
    const to = part("book").style.transform;
    const k = small.width / page.width;
    return [
      { transform: `translate(${small.left - spine.left - (page.left - spine.left) * k}px, ${small.top - spine.top}px) ${to} scale(${k})` },
      { transform: `translate(0px, 0px) ${to} scale(1)` },
    ];
  };
  const around = [part("mat"), part("top"), part("bar")];
  const facing = part(now[0] === start ? "right" : "left");
  const taken: HTMLElement[] = [];
  const take = (picture: HTMLElement) => {
    picture.style.visibility = "hidden";
    taken.push(picture);
  };
  const grown = flat ? null : way(from, start);
  for (const el of around) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: flat ? 120 : 240, easing: "ease-out" });
  if (grown) {
    take(from);
    part("book").animate(grown, { duration: 480, easing: OUT });
    if (now.length > 1) facing.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], { duration: 480 });
  } else part("book").animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });

  const end = () => {
    if (over) return;
    over = true;
    book.dispose();
    letGo();
    unlock();
    for (const picture of taken) picture.style.visibility = "";
    if (dialog.open) dialog.close();
  };
  let leaving = false;
  return {
    book,
    end,
    close() {
      if (leaving) return;
      leaving = true;
      const list = from.closest("ul");
      const home = now.map((n) => ({ n, picture: list?.querySelector<HTMLElement>(`a[data-doc="${href}"][data-page="${n}"] img`) })).find((h) => h.picture);
      const back = flat || zoomed || !home?.picture ? null : way(home.picture, home.n);
      const fill = { fill: "forwards" as const };
      const last = [...around.map((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: back ? 240 : 140, easing: "ease-out", ...fill }))];
      if (back && home?.picture) {
        take(home.picture);
        last.push(part("book").animate(back.reverse(), { duration: 300, easing: OUT, ...fill }));
        if (now.length > 1) part(now[0] === home.n ? "right" : "left").animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, ...fill });
      } else last.push(part("book").animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, ...fill }));
      Promise.allSettled(last.map((a) => a.finished)).then(() => {
        end();
        told.closed();
      });
    },
  };
}

const ICONS = {
  back: "M15 5l-7 7 7 7",
  on: "M9 5l7 7-7 7",
  in: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.4 15.4 20 20M7.8 10.5h5.4M10.5 7.8v5.4",
  out: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.4 15.4 20 20M7.8 10.5h5.4",
  file: "M8 16 17 7M9.5 6.5H17.5V14.5",
};
const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={ICONS[name]} />
  </svg>
);

/** A report open on the reading desk, its pages turned like paper. */
export function Reader({ reading, onClosed }: { reading: Reading; onClosed: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openRef = useRef<Open | null>(null);
  const [view, setView] = useState<View>({ pages: [reading.start], first: reading.start === 1, last: reading.start === reading.pages, zoomed: false });
  const [words, setWords] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const open = present(dialogRef.current!, reading, { view: setView, words: setWords, failed: () => setFailed(true), closed: onClosed });
    openRef.current = open;
    return open.end;
  }, [reading, onClosed]);

  useBackCloses(true, () => openRef.current?.close());

  const { pages, title, href } = reading;
  const many = pages > 1;
  return (
    <dialog
      ref={dialogRef}
      className="rdr"
      aria-labelledby="rdr-title"
      onCancel={(e) => {
        e.preventDefault();
        openRef.current?.close();
      }}
      onKeyDown={(e) => {
        const book = openRef.current?.book;
        if (!book || e.metaKey || e.ctrlKey || e.altKey) return;
        const does: Record<string, () => void> = {
          ...(view.zoomed
            ? { ArrowRight: () => book.pan(0.2, 0), ArrowLeft: () => book.pan(-0.2, 0), ArrowDown: () => book.pan(0, 0.2), ArrowUp: () => book.pan(0, -0.2) }
            : { ArrowRight: () => book.turn(1, true), ArrowLeft: () => book.turn(-1, true) }),
          PageDown: () => book.turn(1, true),
          PageUp: () => book.turn(-1, true),
          Home: () => book.go(1),
          End: () => book.go(pages),
          "+": () => book.zoom(true),
          "=": () => book.zoom(true),
          "-": () => book.zoom(false),
        };
        if (!Object.hasOwn(does, e.key)) return;
        e.preventDefault();
        does[e.key]();
      }}
    >
      <div className="rdr-mat dk-mat" aria-hidden />
      <div className="rdr-stage" aria-hidden>
        <div className="rdr-room">
          <div className="rdr-book">
            <div className="rdr-page rdr-left" />
            <div className="rdr-page rdr-right" />
            <canvas className="rdr-curl" />
          </div>
        </div>
      </div>
      <header className="rdr-top">
        <h2 id="rdr-title" className="rdr-title">
          {title}
        </h2>
        <button type="button" className="dk-btn dk-btn--ghost rdr-close" onClick={() => openRef.current?.close()}>
          Close
        </button>
      </header>
      <div className="rdr-gap" />
      <footer className="rdr-bar">
        {many ? (
          <div className="rdr-turns">
            <button type="button" className="dk-btn dk-btn--ghost rdr-icon" aria-label="Previous page" aria-disabled={view.first} onClick={() => openRef.current?.book.turn(-1)}>
              <Icon name="back" />
            </button>
            <p className="rdr-count" role="status">
              {view.pages.length > 1 ? "Pages " : "Page "}
              <RollNumber value={`${view.pages[0]}`} />
              {view.pages.length > 1 ? (
                <>
                  {" and "}
                  <RollNumber value={`${view.pages[1]}`} />
                </>
              ) : null}{" "}
              <span className="rdr-of">of {pages}</span>
            </p>
            <button type="button" className="dk-btn dk-btn--ghost rdr-icon" aria-label="Next page" aria-disabled={view.last} onClick={() => openRef.current?.book.turn(1)}>
              <Icon name="on" />
            </button>
          </div>
        ) : null}
        <div className="rdr-tools">
          <button type="button" className="dk-btn dk-btn--ghost rdr-tool" onClick={() => openRef.current?.book.zoom(!view.zoomed)}>
            <Cross on={view.zoomed} a={<Icon name="in" />} b={<Icon name="out" />} />
            <span className="rdr-word">
              <Swap on={view.zoomed} a="Zoom in" b="Zoom out" />
            </span>
          </button>
          <a className="dk-btn dk-btn--ghost rdr-tool" href={view.pages[0] > 1 ? `${href}#page=${view.pages[0]}` : href} target="_blank" rel="noopener noreferrer">
            <span className="rdr-word">Open the PDF</span>
            <Icon name="file" />
          </a>
        </div>
      </footer>
      {failed ? (
        <p className="rdr-fail" role="alert">
          The other pages didn’t load here. <a href={href}>Open the PDF</a>
        </p>
      ) : null}
      <div className="sr-only">{words}</div>
    </dialog>
  );
}
