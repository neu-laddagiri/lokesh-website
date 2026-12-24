/**
 * The badge on its lanyard, as a pendulum from the clip's ring. It arrives swinging and settles; flown in from the
 * film, it hangs still until it lands, and the landing sets it off. Pull it aside and let go, and it swings again; a
 * tap gives it a nudge. Under a mouse it also leans a few degrees toward the pointer.
 * It sets CSS variables (--swing on the element, --lean-x, --lean-y and the sheen's place), and only while it moves.
 */

/** Seconds for one swing there and back. */
const PERIOD = 1.45;
/** Seconds for a swing to shrink to about a third. */
const DECAY = 1.15;
const FURTHEST = 0.6;
const ARRIVES_AT = -0.19;
const NUDGE = 1.9;
/** How hard the landing sets it off. */
const LANDING = -0.85;
/** The most it leans toward the pointer, in degrees. */
const LEAN = 7;

const SPRING = ((2 * Math.PI) / PERIOD) ** 2;
const DRAG = 2 / DECAY;

const clamp = (v: number, most: number) => Math.min(most, Math.max(-most, v));

/** `landsAt`: ms until the badge gets here, when it doesn't arrive on its strap. */
export function hang(el: HTMLElement, landsAt = 0): () => void {
  let angle = landsAt ? 0 : ARRIVES_AT;
  let speed = 0;
  let raf = 0;
  let last = 0;
  let held: { id: number; grip: number; at: number; moved: boolean } | null = null;

  const draw = () => el.style.setProperty("--swing", `${angle.toFixed(4)}rad`);

  /** Where the pointer hangs from the ring: 0 straight down, positive to the left, as CSS turns it. */
  const angleOf = (event: PointerEvent) => {
    const box = (el.offsetParent ?? el).getBoundingClientRect();
    const x = event.clientX - (box.left + el.offsetLeft + el.offsetWidth / 2);
    const y = event.clientY - (box.top + el.offsetTop);
    return Math.atan2(-x, Math.max(1, y));
  };

  const frame = (now: number) => {
    raf = 0;
    const dt = last ? Math.min(1 / 20, (now - last) / 1000) : 1 / 60;
    last = now;
    // Two half steps keep the swing steady when a frame runs long.
    for (let i = 0; i < 2; i++) {
      speed += (-SPRING * Math.sin(angle) - DRAG * speed) * (dt / 2);
      angle += speed * (dt / 2);
    }
    if (Math.abs(angle) < 0.0006 && Math.abs(speed) < 0.004) {
      angle = 0;
      speed = 0;
      last = 0;
      draw();
      return;
    }
    draw();
    raf = requestAnimationFrame(frame);
  };
  const run = () => {
    if (!raf && !held) raf = requestAnimationFrame(frame);
  };

  const down = (event: PointerEvent) => {
    if (held || event.button !== 0) return;
    held = { id: event.pointerId, grip: angleOf(event) - angle, at: event.timeStamp, moved: false };
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
    speed = 0;
    el.setPointerCapture(event.pointerId);
    el.setAttribute("data-held", "");
  };
  const move = (event: PointerEvent) => {
    if (held && event.pointerId === held.id) {
      const next = clamp(angleOf(event) - held.grip, FURTHEST);
      const dt = Math.max(0.004, (event.timeStamp - held.at) / 1000);
      if (Math.abs(next - angle) > 0.002) held.moved = true;
      // The speed it is let go with: the last few moves, smoothed.
      speed = speed * 0.6 + clamp((next - angle) / dt, 9) * 0.4;
      angle = next;
      held.at = event.timeStamp;
      draw();
      return;
    }
    if (event.pointerType !== "mouse") return;
    const box = el.getBoundingClientRect();
    const u = (event.clientX - box.left) / box.width;
    const v = (event.clientY - box.top) / box.height;
    el.style.setProperty("--lean-x", `${((0.5 - v) * 2 * LEAN).toFixed(2)}deg`);
    el.style.setProperty("--lean-y", `${((u - 0.5) * 2 * LEAN).toFixed(2)}deg`);
    el.style.setProperty("--sheen-x", `${(u * 100).toFixed(1)}%`);
    el.style.setProperty("--sheen-y", `${(v * 100).toFixed(1)}%`);
    el.setAttribute("data-near", "");
  };
  const up = (event: PointerEvent) => {
    if (!held || event.pointerId !== held.id) return;
    if (!held.moved) speed = event.type === "pointerup" ? (angle > 0 ? -NUDGE : NUDGE) : 0;
    else if (event.timeStamp - held.at > 90) speed = 0;
    held = null;
    el.removeAttribute("data-held");
    run();
  };
  const leave = () => {
    el.style.setProperty("--lean-x", "0deg");
    el.style.setProperty("--lean-y", "0deg");
    el.removeAttribute("data-near");
  };

  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
  el.addEventListener("pointerleave", leave);
  draw();
  const landing = window.setTimeout(() => {
    if (landsAt) speed = LANDING;
    run();
  }, landsAt);

  return () => {
    window.clearTimeout(landing);
    cancelAnimationFrame(raf);
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerup", up);
    el.removeEventListener("pointercancel", up);
    el.removeEventListener("pointerleave", leave);
  };
}
