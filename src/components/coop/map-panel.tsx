"use client";

import type { Map as MaplibreMap } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { COOP_MAP } from "@/lib/coop";
import { COOP_MAP_STYLE, OFFICE, applyCoopStyle, webglSupport, zooms } from "./intro/coop-map";
import { BostonCity } from "./intro/map-fallback";
import { readPalette, watchPalette } from "./palette";
import { SwapOf } from "@/components/v4/shell/swap";
import { useReducedMotion } from "@/components/v4/desk/kit/hooks";

/**
 * The live map on the desk, printed as a sheet: Lafayette City Center in 3D,
 * slowly turning until someone drags it or pauses it. Its colors are the
 * page's, and follow a theme change while it is open.
 */

/** The pin: the desk's yellow, outlined in ink (CSS variables, so it follows the theme). */
const PIN_SVG = `<svg width="32" height="44" viewBox="0 0 32 44" aria-hidden="true"><path d="M16 42.5C16 42.5 30 26.4 30 15.8A14 14 0 0 0 2 15.8C2 26.4 16 42.5 16 42.5Z" fill="#ffd21f" stroke="#131313" stroke-width="2.4"/><circle cx="16" cy="15.8" r="5" fill="#131313"/></svg>`;
const ORBIT_DEG_PER_S = 3.2;
const VIEW = { pitch: 50, bearing: -20 } as const;

export function MapPanel() {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MaplibreMap | null>(null);
  const still = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const [mode, setMode] = useState<"loading" | "map" | "fallback">("loading");
  const [touch, setTouch] = useState(false);
  const [moved, setMoved] = useState(false);
  const movedRef = useRef(false);
  const homeZoomRef = useRef(zooms("desktop").panel);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let raf = 0;
    let stopWatching = () => {};
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fallback = () => {
      if (!cancelled) setMode("fallback");
    };
    if (webglSupport() !== "hardware") {
      fallback();
      return () => {
        cancelled = true;
      };
    }
    const timer = window.setTimeout(fallback, 6000);
    // Under a finger the page still scrolls over the map, so moving the map takes two.
    const touch = window.matchMedia("(pointer: coarse)").matches;
    homeZoomRef.current = zooms(window.innerWidth < 640 ? "phone" : "desktop").panel;

    void import("maplibre-gl")
      .then((maplibregl) => {
        if (cancelled) return;
        const map = new maplibregl.Map({
          container: host,
          style: COOP_MAP_STYLE,
          center: [OFFICE[0], OFFICE[1]],
          zoom: homeZoomRef.current,
          pitch: VIEW.pitch,
          bearing: VIEW.bearing,
          maxPitch: 70,
          minZoom: 11.5,
          maxZoom: 18,
          attributionControl: false,
          cooperativeGestures: touch,
          dragRotate: true,
          fadeDuration: 0,
        });
        mapRef.current = map;
        map.addControl(new maplibregl.AttributionControl({ compact: false }), "bottom-right");
        map.getCanvas().setAttribute(
          "aria-label",
          `Map of ${COOP_MAP.officeLabel}. Drag, or use the arrow keys, to look around.`,
        );
        const palette = readPalette();
        map.on("style.load", () => applyCoopStyle(map, { globe: false, palette }));
        stopWatching = watchPalette(palette, (next) => {
          if (map.isStyleLoaded()) applyCoopStyle(map, { globe: false, palette: next });
        });
        const pin = document.createElement("div");
        pin.innerHTML = PIN_SVG;
        new maplibregl.Marker({ element: pin, anchor: "bottom" }).setLngLat([OFFICE[0], OFFICE[1]]).addTo(map);
        // The orbit moves the camera every frame, and any camera move cancels a gesture in
        // progress, so the orbit stops on the first touch of the map, before a drag can begin.
        const stopOrbit = () => {
          if (movedRef.current) return;
          movedRef.current = true;
          setMoved(true);
        };
        map.on("mousedown", stopOrbit);
        map.on("touchstart", stopOrbit);
        map.on("wheel", stopOrbit);
        map.getCanvas().addEventListener("keydown", stopOrbit);

        map.once("idle", () => {
          if (cancelled) return;
          window.clearTimeout(timer);
          setMode("map");
          setTouch(touch);
          let last = performance.now();
          const spin = (now: number) => {
            raf = requestAnimationFrame(spin);
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            if (pausedRef.current || movedRef.current || reduceMotion || document.hidden || map.isEasing()) return;
            map.setBearing(map.getBearing() + ORBIT_DEG_PER_S * dt);
          };
          raf = requestAnimationFrame(spin);
        });
      })
      .catch(fallback);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
      stopWatching();
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  const recenter = () => {
    const map = mapRef.current;
    if (!map) return;
    movedRef.current = false;
    setMoved(false);
    map.flyTo({ center: [OFFICE[0], OFFICE[1]], zoom: homeZoomRef.current, pitch: VIEW.pitch, bearing: VIEW.bearing, duration: 1400 });
  };

  return (
    <section aria-label={`Map of ${COOP_MAP.officeLabel}`} className="ce-map">
      <div className="ce-map__view">
        {mode === "fallback" && (
          <>
            <BostonCity labelSize={36} />
            {/* The office block sits at the drawing's center; the pin marks it like the live map's. */}
            <span
              aria-hidden
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-full"
              dangerouslySetInnerHTML={{ __html: PIN_SVG }}
            />
          </>
        )}
        {/* MapLibre sets position: relative on its container, so it gets an inner host that fills this layer. */}
        <div className="absolute inset-0 transition-opacity duration-300" style={{ opacity: mode === "map" ? 1 : 0 }}>
          <div ref={hostRef} className="h-full w-full" />
        </div>
        {/* One control at a time: stop the turning, or, once someone has moved the map, bring it back. */}
        {mode === "map" && (moved || !still) && (
          <button
            type="button"
            className="dk-btn ce-map__btn"
            onClick={moved ? recenter : () => setPaused((now) => !now)}
          >
            <SwapOf at={moved ? 2 : paused ? 1 : 0} of={["Pause", "Play", "Recenter"]} />
            <span className="sr-only">{moved ? " the map" : " the map’s turn"}</span>
          </button>
        )}
      </div>
      <p className="ce-map__caption">
        <span>{COOP_MAP.officeLabel}</span>
        {mode === "map" && <span className="ce-map__hint">{touch ? "Two fingers move it" : "Drag to look around"}</span>}
      </p>
    </section>
  );
}
