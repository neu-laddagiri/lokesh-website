"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import { useTip } from "../../desk/kit/use-tip";
import type { Painter, Tower } from "./paint";

const sameTower = (a: Tower, b: Tower) => a.name === b.name && a.x === b.x;

/** How long a tapped tower keeps its lights on (ms). */
const TAPPED = 2600;

/**
 * Boston from across the river, standing behind the name in the footer, with the sun, the moon and the stars where
 * they are over the city at this minute. A tower that is pointed at turns its lights on and says what it is. The
 * drawing and its data load when the footer is near.
 */
export function Skyline({ minute }: { minute: string | null }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const skyRef = useRef<HTMLCanvasElement>(null);
  const cityRef = useRef<HTMLCanvasElement>(null);
  const painter = useRef<Painter | null>(null);
  const tapped = useRef(0);
  const [tip, showTip] = useTip(sameTower);

  useEffect(() => {
    const box = boxRef.current;
    const [sky, city] = [skyRef.current, cityRef.current];
    const footer = box?.closest("footer");
    if (!box || !sky || !city || !footer) return;
    let gone = false;
    // The footer itself is watched: until the page has lifted off it, what is inside counts as hidden.
    const near = new IntersectionObserver(
      (all) => {
        if (!all.some((e) => e.isIntersecting)) return;
        near.disconnect();
        import("./paint").then(
          ({ mount }) => {
            if (!gone) painter.current = mount(box, sky, city);
          },
          () => {},
        );
      },
      { rootMargin: "800px 0px" },
    );
    near.observe(footer);
    return () => {
      gone = true;
      near.disconnect();
      window.clearTimeout(tapped.current);
      painter.current?.stop();
      painter.current = null;
    };
  }, []);

  useEffect(() => painter.current?.sky(), [minute]);

  const point = (e: PointerEvent<HTMLElement>) => {
    const at = e.currentTarget.getBoundingClientRect();
    showTip(painter.current?.point(e.clientX - at.left, e.clientY - at.top) ?? null);
  };
  const leave = () => {
    painter.current?.point(-1, -1);
    showTip(null);
  };

  return (
    <div
      ref={boxRef}
      className="v4f__city"
      role="img"
      aria-label="Line drawing of Boston’s skyline from across the Charles River, to scale: the Zakim Bridge, downtown, 200 Clarendon, the Prudential Tower and One Dalton."
      onPointerMove={(e) => e.pointerType === "mouse" && point(e)}
      onPointerLeave={(e) => e.pointerType === "mouse" && leave()}
      onPointerUp={(e) => {
        if (e.pointerType === "mouse") return;
        point(e);
        window.clearTimeout(tapped.current);
        tapped.current = window.setTimeout(leave, TAPPED);
      }}
    >
      <canvas ref={skyRef} className="v4f__sky" />
      <canvas ref={cityRef} />
      {tip && (
        <span className="dk-tip v4f__tip" data-leaving={tip.leaving || undefined} style={{ translate: `clamp(50% + 8px, ${tip.x}px, ${tip.wide - 8}px - 50%) ${tip.y}px` }}>
          {tip.name} <b>{tip.feet} ft</b>
        </span>
      )}
    </div>
  );
}
