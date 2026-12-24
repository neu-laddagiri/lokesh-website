"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePhoneWake } from "@/components/v4/desk/kit/canvas-still";
import { useDeskFonts, useWebGL } from "@/components/v4/desk/kit/hooks";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import { DATA_SKILLS, ROWS, usesSkill } from "./laptop-data";
import { createLaptopStore } from "./laptop-store";
import "./laptop.css";

const LaptopScene = guarded(dynamic(() => import("./laptop-scene"), { ssr: false }));

/**
 * What is inside, read from the machine itself (processor, graphics, memory, drive, wireless) and from
 * Notebookcheck's review of this model, the GA403WW (73 Wh battery, one M.2 2280 slot, soldered memory, the panel).
 */
const PARTS = [
  { id: "Cpu", text: "AMD Ryzen AI 9 HX 370", side: "l" },
  { id: "Gpu", text: "NVIDIA GeForce RTX 5080 Laptop GPU", side: "r" },
  { id: "Ram", text: "32 GB LPDDR5X-8000, soldered", side: "t" },
  { id: "Ssd", text: "2 TB WD SN740 SSD, M.2 2280", side: "l" },
  { id: "Wifi", text: "MediaTek Wi-Fi 7 (MT7925)", side: "r" },
  { id: "Battery", text: "73 Wh battery", side: "t" },
  { id: "Fans", text: "Two fans, four heat pipes", side: "t" },
  { id: "Display", text: "14-inch OLED, 2880 x 1800, 120 Hz", side: "t" },
] as const;

/**
 * /projects opens on his laptop: the projects are on its screen. Push the mouse (or point at the screen) and click
 * one to open it; type and the keys move; the function keys carry his twelve data skills and filter the list. The
 * same controls are real buttons and links for keyboards and screen readers.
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
  const onOpen = useCallback(
    (row: number) => {
      const r = ROWS[row];
      if (r) router.push(r.entry.href);
    },
    [router],
  );
  const pick = (s: string) => store.setSkill(skill === s ? null : s);
  const count = skill ? ROWS.filter((r) => usesSkill(r.entry.id, skill)).length : ROWS.length;

  // The opener is pinned while it scrolls: 0 at the top, 1 when the cards are all out on the desk.
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const span = r.height - innerHeight;
      store.setOut(span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0);
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => {
      removeEventListener("scroll", on);
      removeEventListener("resize", on);
      cancelAnimationFrame(raf);
    };
  }, [store]);

  return (
    <section ref={section} className="lp" aria-labelledby="lp-title" data-live={live || undefined} data-none={none || undefined}>
      <div className="lp-pin">
      <div className={none ? "wrap" : "lp-copy"}>
        <h1 id="lp-title" className="lp-title">
          Projects
        </h1>
        {none ? (
          <p className="lp-lede">
            The 3D laptop that belongs here didn&apos;t load. Every project is below, with its figure and its links.
          </p>
        ) : (
          <>
            <p className="lp-lede">
              This is my laptop, and my projects are on its screen. Push the mouse or point at the screen, and click one
              to open it. The function keys are the skills behind them.
            </p>
            <p className="lp-status" aria-live="polite">
              {skill ? `${skill}: ${count} ${count === 1 ? "project" : "projects"}` : "F1 to F12: the skills behind them"}
            </p>
            <button type="button" className="lp-apart" aria-pressed={apart} onClick={() => store.setApart(!apart)}>
              {apart ? "Put it back together" : "Take it apart"}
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
      {none ? null : (
        <div ref={stage} className="lp-stage">
          <div className="lp-parts" aria-hidden={!apart}>
            {PARTS.map((p) => (
              <span key={p.id} className="lp-part" data-part={p.id} data-side={p.side}>
                <span className="lp-part__text">{p.text}</span>
              </span>
            ))}
          </div>
          {fonts && awake ? (
            <LaptopScene stage={stage} fonts={fonts} store={store} onOpen={onOpen} onReady={() => setLive(true)} />
          ) : null}
        </div>
      )}
      </div>
    </section>
  );
}
