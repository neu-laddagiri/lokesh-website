"use client";

import { useEffect, useRef } from "react";
import { LEGS, SHEET } from "./field-geo";
import { MAP_PX, paintMap, type Fonts, type MapText } from "./field-paint";

/**
 * The trip's map for browsers without WebGL: the same print the desk uses,
 * with all ten flights pencilled in and numbered, painted once on a 2D
 * canvas. The folds are shaded the way the desk light falls on the paper.
 * Loaded only when WebGL is missing.
 */
export default function FieldStill({ fonts, text }: { fonts: Fonts; text: MapText }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const print = paintMap(fonts, text);
    c.width = print.width;
    c.height = print.height;
    const g = c.getContext("2d");
    if (!g) return;
    const k = MAP_PX;
    g.drawImage(print, 0, 0);

    // Four panels across, folded like an accordion: those facing the light are a touch brighter.
    const pw = (SHEET.w / 4) * k;
    for (let i = 0; i < 4; i++) {
      const x = i * pw;
      const lit = i % 2 === 0;
      const grd = g.createLinearGradient(x, 0, x + pw, 0);
      grd.addColorStop(0, lit ? "rgba(255, 255, 255, 0.02)" : "rgba(70, 56, 34, 0.09)");
      grd.addColorStop(1, lit ? "rgba(255, 255, 255, 0.12)" : "rgba(70, 56, 34, 0.02)");
      g.fillStyle = grd;
      g.fillRect(x, 0, pw, c.height);
    }
    // The middle fold, a soft valley.
    const mid = g.createLinearGradient(0, c.height / 2 - 0.6 * k, 0, c.height / 2 + 0.6 * k);
    mid.addColorStop(0, "rgba(70, 56, 34, 0)");
    mid.addColorStop(0.5, "rgba(70, 56, 34, 0.08)");
    mid.addColorStop(1, "rgba(70, 56, 34, 0)");
    g.fillStyle = mid;
    g.fillRect(0, c.height / 2 - 0.6 * k, c.width, 1.2 * k);

    // Every flight in pencil, then its number beside it.
    g.lineCap = "round";
    g.lineJoin = "round";
    g.strokeStyle = "rgba(42, 43, 48, 0.9)";
    g.lineWidth = 0.12 * k;
    for (const leg of LEGS) {
      g.beginPath();
      leg.pts.forEach(([u, v], i) => (i === 0 ? g.moveTo(u * k, v * k) : g.lineTo(u * k, v * k)));
      g.stroke();
    }
    g.fillStyle = "rgba(42, 43, 48, 0.92)";
    g.textAlign = "center";
    g.textBaseline = "middle";
    LEGS.forEach((leg, i) => {
      const [u, v] = leg.label;
      const label = String(i + 1);
      g.lineWidth = 0.055 * k;
      g.beginPath();
      g.arc(u * k, v * k, 0.4 * k, 0, Math.PI * 2);
      g.stroke();
      g.font = `700 ${(label.length > 1 ? 0.36 : 0.42) * k}px ${fonts.mono}`;
      g.fillText(label, u * k, v * k + 0.02 * k);
    });
  }, [fonts, text]);

  return <canvas ref={ref} className="fd-still" />;
}
