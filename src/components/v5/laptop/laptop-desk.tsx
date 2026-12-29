"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { usePhoneWake } from "@/components/v4/desk/kit/canvas-still";
import { StageStill } from "@/components/v5/story/stage-still";
import { useDeskFonts, useReducedMotion, useWebGL } from "@/components/v4/desk/kit/hooks";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import { Swap } from "@/components/v4/shell/swap";
import { usePlayOnce } from "@/components/v5/kit/play-once";
import { FILE_DRAWERS } from "./cabinet/cabinet-data";
import { DATA_SKILLS, ROWS, usesSkill } from "./laptop-data";
import { createLaptopStore } from "./laptop-store";
import "./laptop.css";

const LaptopScene = guarded(dynamic(() => import("./laptop-scene"), { ssr: false }));

/**
 * What is inside, read from the machine itself (processor, graphics, memory, drive, wireless) and from
 * Notebookcheck's review of this model, the GA403WW (73 Wh battery, one M.2 2280 slot, soldered memory, the panel).
 */
const PARTS = [
  { id: "Display", text: "14-inch OLED, 2880 x 1800, 120 Hz", short: "14-inch OLED, 120 Hz", side: "t" },
  { id: "Cpu", text: "AMD Ryzen AI 9 HX 370", short: "Ryzen AI 9 HX 370", side: "l" },
  { id: "Gpu", text: "NVIDIA GeForce RTX 5080 Laptop GPU", short: "RTX 5080 Laptop GPU", side: "r" },
  { id: "Ram", text: "32 GB LPDDR5X-8000, soldered", short: "32 GB LPDDR5X-8000", side: "t" },
  { id: "Fans", text: "Two fans, four heat pipes", short: "Two fans, four heat pipes", side: "r" },
  { id: "Wifi", text: "MediaTek Wi-Fi 7 (MT7925)", short: "MediaTek Wi-Fi 7", side: "l" },
  { id: "Ssd", text: "2 TB WD SN740 SSD, M.2 2280", short: "2 TB WD SN740 SSD", side: "r" },
  { id: "Battery", text: "73 Wh battery", short: "73 Wh battery", side: "b" },
] as const;

/**
 * /projects opens on his laptop: the projects are on its screen. Push the mouse (or point at the screen) and click
 * one to open it; type and the keys move; the function keys carry his twelve data skills and filter the list. As the
 * page scrolls, every project's card leaves the screen and files itself in the cabinet beside it, a drawer for each
 * kind of project; the drawers open. The same controls are real buttons and links for keyboards and screen readers.
 */
export function LaptopDesk() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const webgl = useWebGL(LaptopScene);
  // No WebGL, or the laptop never arrived: the words say so, and the list under them follows at once.
  const none = webgl === false;
  const fonts = useDeskFonts(section);
  // Phones wait for the first scroll, touch or key before fetching the 3D (the title stays the first paint).
  const [awake] = usePhoneWake();
  const [live, setLive] = useState(false);
  const [store] = useState(createLaptopStore);
  const skill = useSyncExternalStore(store.subscribe, () => store.read().skill, () => null);
  const apart = useSyncExternalStore(store.subscribe, () => store.read().apart, () => false);
  const drawer = useSyncExternalStore(store.subscribe, () => store.read().drawer, () => -1);
  const reduced = useReducedMotion();
  // Clicking a project dives into it: the camera goes for its row (or its card) while its page is fetched, and the page
  // comes out of the end of that. Should it take long, the camera comes back up.
  const [diving, setDiving] = useState(false);
  const leaving = useRef<number[]>([]);
  useEffect(() => () => leaving.current.forEach((t) => clearTimeout(t)), []);
  const onAim = useCallback(
    (row: number) => {
      const r = ROWS[row];
      if (r) router.prefetch(r.entry.href);
    },
    [router],
  );
  const onOpen = useCallback(
    (row: number, from: "screen" | "card" = "screen") => {
      const r = ROWS[row];
      if (!r || store.read().dive >= 0) return;
      if (reduced) {
        router.push(r.entry.href);
        return;
      }
      onAim(row);
      // The old page goes on growing from the middle of the desk once the new one takes over (globals.css, zoom-in).
      const box = stage.current?.getBoundingClientRect();
      if (box) {
        const root = document.documentElement.style;
        root.setProperty("--zoom-x", `${Math.round(box.left + box.width / 2)}px`);
        root.setProperty("--zoom-y", `${Math.round(scrollY + box.top + box.height / 2)}px`);
      }
      store.setDive(row, from);
      setDiving(true);
      leaving.current = [
        window.setTimeout(() => router.push(r.entry.href, { transitionTypes: ["zoom-in"] }), 250),
        window.setTimeout(() => {
          store.setDive(-1);
          setDiving(false);
        }, 4000),
      ];
    },
    [router, store, reduced, onAim],
  );
  const pick = (s: string) => store.setSkill(skill === s ? null : s);
  const count = skill ? ROWS.filter((r) => usesSkill(r.entry.id, skill)).length : ROWS.length;

  // The opener is pinned while it scrolls: 0 at the top, 1 when every card is filed, and filed they stay.
  const pin = useRef<HTMLDivElement>(null);
  const play = usePlayOnce("projects", section, pin, store.setOut, { on: !none && !reduced, wait: !live });

  // Opening a drawer before that files the cards at once, so there is nothing left to scroll through. Escape shuts it.
  useEffect(() => {
    if (drawer < 0) return;
    play.show(1);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("[aria-modal='true']")) return;
      const inside = stage.current?.querySelector(".lp-files")?.contains(document.activeElement);
      store.setDrawer(-1);
      if (inside) stage.current?.querySelectorAll<HTMLElement>(".lp-drawer")[drawer]?.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [drawer, play, store]);

  return (
    <section ref={section} className="lp" style={{ "--told": play.told } as CSSProperties} aria-labelledby="lp-title" data-live={live || undefined} data-none={none || undefined} data-diving={diving || undefined} data-drawer={drawer >= 0 || undefined} data-apart={apart || undefined}>
      <div ref={pin} className="lp-pin">
      <div className={none ? "wrap" : "lp-copy"}>
        <h1 id="lp-title" className="lp-title">
          Projects
        </h1>
        {none ? (
          <p className="lp-lede">
            The 3D laptop that belongs here didn’t load. Every project is below, with its figure and its links.
          </p>
        ) : (
          <>
            <p className="lp-lede">
              This is my laptop, and my projects are on its screen.{" "}
              <span className="lp-mouse">Point at one and click it, or open a drawer of the filing cabinet.</span>
              <span className="lp-touch">Tap one to open it, or open a drawer of the filing cabinet.</span>
            </p>
            <p className="lp-status" aria-live="polite">
              {skill ? `${skill}: ${count} ${count === 1 ? "project" : "projects"}` : "F1 to F12: the skills behind them"}
            </p>
            <button type="button" className="lp-apart" aria-pressed={apart} onClick={() => store.setApart(!apart)}>
              <Swap fit on={apart} a="Take it apart" b="Put it back together" />
            </button>
            <div className="lp-skills" role="group" aria-label="Filter the projects by skill">
              {DATA_SKILLS.map((s, i) => (
                <button key={s} type="button" aria-pressed={skill === s} onClick={() => pick(s)} className="lp-skill">
                  <span className="lp-skill__f" aria-hidden="true">
                    F{i + 1}
                  </span>
                  {s}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      {/* A phone has no room for words beside the parts: numbered dots, and what they are over the laptop. */}
      {apart ? (
        <ol className="lp-legend" aria-label="What is inside">
          {PARTS.map((p, i) => (
            <li key={p.id}>
              <b aria-hidden="true">{i + 1}</b>
              {p.short}
            </li>
          ))}
        </ol>
      ) : null}
      {none ? null : (
        <div ref={stage} className="lp-stage" data-live={live || undefined}>
          <div className="lp-parts" aria-hidden={!apart}>
            {PARTS.map((p, i) => (
              <i key={p.id} className="lp-dot" data-part={p.id} data-n={i + 1} />
            ))}
            {PARTS.map((p) => (
              <span key={p.id} className="lp-tag" data-tag={p.id} data-side={p.side}>
                <span className="lp-long">{p.text}</span>
                <span className="lp-short">{p.short}</span>
              </span>
            ))}
          </div>
          {fonts && awake ? (
            <LaptopScene stage={stage} fonts={fonts} store={store} onOpen={onOpen} onAim={onAim} onReady={() => setLive(true)} />
          ) : null}
          <StageStill id="projects" live={live} />
          <div className="lp-cabinet" role="group" aria-label="The filing cabinet’s drawers">
            {FILE_DRAWERS.map((d, i) => (
              <button
                key={d.kind.id}
                type="button"
                className="lp-drawer"
                aria-expanded={drawer === i}
                aria-label={`${d.rows.length} ${d.name} projects`}
                onClick={() => store.setDrawer(drawer === i ? -1 : i)}
                onPointerEnter={() => store.setPeek(i)}
                onPointerLeave={() => store.setPeek(-1)}
                onFocus={() => store.setPeek(i)}
                onBlur={() => store.setPeek(-1)}
              >
                <span className="lp-drawer__n badge-pop" style={{ background: d.kind.color, color: d.kind.ink, "--i": i } as CSSProperties}>
                  {d.rows.length}
                </span>{" "}
                {d.name}
              </button>
            ))}
            {drawer >= 0 ? (
              <>
                {/* The open drawer's cards as links: one that has the focus comes up out of the drawer. */}
                <ul className="lp-files" aria-label={`Projects in ${FILE_DRAWERS[drawer].name}`}>
                  {FILE_DRAWERS[drawer].rows.map((row) => (
                    <li key={row}>
                      <Link href={ROWS[row].entry.href} prefetch={false} onFocus={() => store.setCard(row)} onBlur={() => store.setCard(-1)}>
                        {ROWS[row].print.title}
                      </Link>
                    </li>
                  ))}
                </ul>
                <button type="button" className="lp-back" onClick={() => store.setDrawer(-1)}>
                  Back to the laptop
                </button>
              </>
            ) : null}
          </div>
        </div>
      )}
      </div>
    </section>
  );
}
