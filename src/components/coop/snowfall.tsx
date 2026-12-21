"use client";

import { useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";
import { alpha, readPalette, watchPalette, type CoopPalette } from "./palette";

/**
 * Light snow behind the co-op panels: the co-op starts in January, in Boston.
 * One canvas, one soft-edged sprite. Depth is size, speed, and opacity
 * together (near flakes are larger, faster, and brighter), under a slow,
 * shifting wind. The loop stops while the dialog's motion is paused, while the
 * tab is hidden, and while the canvas is off screen. Reduced motion: no snow.
 */

const SPRITE = 64;

type Flake = { x: number; y: number; z: number; r: number; sway: number; freq: number; phase: number };

/** Near-white in both themes: the paper in light, the ink in dark (the backdrop under it is dark either way). */
function snowColor(palette: CoopPalette) {
  return palette.dark ? palette.ink : palette.paper;
}

function makeSprite(color: string): HTMLCanvasElement {
  const sprite = document.createElement("canvas");
  sprite.width = SPRITE;
  sprite.height = SPRITE;
  const ctx = sprite.getContext("2d");
  if (ctx) {
    const c = SPRITE / 2;
    const gradient = ctx.createRadialGradient(c, c, 0, c, c, c);
    // Fading to the same color at zero alpha, so the soft edge never darkens.
    gradient.addColorStop(0, color);
    gradient.addColorStop(0.55, color);
    gradient.addColorStop(1, alpha(color, 0));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, SPRITE, SPRITE);
  }
  return sprite;
}

export function Snowfall({ paused }: { paused: boolean }) {
  const reduceMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  const wakeRef = useRef<() => void>(() => {});

  useEffect(() => {
    pausedRef.current = paused;
    wakeRef.current();
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || reduceMotion) return;

    let sprite = makeSprite(snowColor(readPalette()));
    const stopWatching = watchPalette(readPalette(), (palette) => {
      sprite = makeSprite(snowColor(palette));
    });

    let width = 0;
    let height = 0;
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();

    const random = (a: number, b: number) => a + Math.random() * (b - a);
    const spawn = (anywhere: boolean, z = Math.random()): Flake => ({
      x: random(-20, width + 20),
      y: anywhere ? random(-20, height) : random(-40, -8),
      z,
      r: 0.9 + 2.5 * z ** 1.4,
      sway: 4 + 14 * z,
      freq: random(0.12, 0.42),
      phase: random(0, Math.PI * 2),
    });
    // Gentle: about one flake per 11,000 square pixels, 40 to 140 in all.
    const count = Math.round(Math.min(140, Math.max(40, (width * height) / 11000)));
    const flakes = Array.from({ length: count }, () => spawn(true)).sort((a, b) => a.z - b.z);

    const onResize = () => {
      size();
      for (const flake of flakes) if (flake.x > width + 20) flake.x = random(-20, width + 20);
    };
    window.addEventListener("resize", onResize);

    let raf = 0;
    let last = 0;
    let clock = 0;
    let fade = 0;
    let onScreen = true;

    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      clock += dt;
      fade = Math.min(1, fade + dt / 1.2);
      // A slow wind that shifts direction now and then; near flakes feel more of it.
      const wind = 9 * Math.sin(clock * 0.11) + 5 * Math.sin(clock * 0.29 + 1.7);
      ctx.clearRect(0, 0, width, height);
      for (const flake of flakes) {
        flake.y += (14 + 46 * flake.z) * dt;
        flake.x += (wind * (0.3 + 0.7 * flake.z) + Math.cos(clock * flake.freq * Math.PI * 2 + flake.phase) * flake.sway * flake.freq) * dt;
        if (flake.y > height + 10) Object.assign(flake, spawn(false, flake.z));
        if (flake.x < -24) flake.x += width + 48;
        else if (flake.x > width + 24) flake.x -= width + 48;
        const d = flake.r * 2.4;
        ctx.globalAlpha = fade * (0.35 + 0.55 * flake.z);
        ctx.drawImage(sprite, flake.x - d / 2, flake.y - d / 2, d, d);
      }
      ctx.globalAlpha = 1;
      schedule();
    };

    /** Runs the loop only while the snow can be seen and is not paused. */
    const schedule = () => {
      const running = !pausedRef.current && !document.hidden && onScreen;
      if (running && !raf) raf = requestAnimationFrame(frame);
      if (!running && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      if (!running) last = 0;
    };
    wakeRef.current = schedule;

    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      schedule();
    });
    io.observe(canvas);
    document.addEventListener("visibilitychange", schedule);
    schedule();

    return () => {
      wakeRef.current = () => {};
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", schedule);
      window.removeEventListener("resize", onResize);
      stopWatching();
    };
  }, [reduceMotion]);

  if (reduceMotion) return null;
  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0" />;
}
