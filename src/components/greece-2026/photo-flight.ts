/*
 * A photo on its way between its card on the ring and the middle of the screen. It is a sheet of eleven strips: the
 * middle one carries its neighbours, those carry theirs, and each is turned a little further, so the sheet bends as it
 * comes and lies flat when it is there. Only transforms and opacities move, so the page may be busy meanwhile.
 */

const STRIPS = 11;
const MIDDLE = (STRIPS - 1) / 2;
/** Degrees from one strip to the next where it bends most. */
const BEND = 6.5;
const OPEN = 460;
/** Going back is quicker, and bends less. */
const BACK = 360;

export type Flight = {
  /** Resolves when the sheet is where it was going, or, turned round, where it came from. */
  done: Promise<unknown>;
  turnRound(): void;
  remove(): void;
};

const el = (tag: string, name: string, css = "") => {
  const e = document.createElement(tag);
  e.className = name;
  e.style.cssText = css;
  return e;
};

export function fly(air: HTMLElement, src: string, card: DOMRect, big: DOMRect, back: boolean): Flight {
  const timing: KeyframeAnimationOptions = { duration: back ? BACK : OPEN, fill: "both" };
  const all: Animation[] = [];
  /** Nothing at both ends, the most in between. */
  const swell = (e: Element, most: Keyframe, none: Keyframe) =>
    all.push(e.animate([{ ...none, easing: "cubic-bezier(0.3, 0, 0.4, 1)" }, { ...most, offset: back ? 0.45 : 0.32, easing: "cubic-bezier(0.4, 0, 0.3, 1)" }, none], timing));

  const sheet = el("div", "gv-sheet", `left:${big.left}px;top:${big.top}px;width:${big.width}px;height:${big.height}px`);
  const tilt = el("div", "gv-tilt");
  sheet.append(tilt);
  const h = big.height / STRIPS;
  const strip = (i: number, on: HTMLElement) => {
    const side = Math.sign(i - MIDDLE);
    const s = el("div", "gv-strip", `height:${h}px;${side ? (side < 0 ? "bottom:100%;transform-origin:50% 100%" : "top:100%;transform-origin:50% 0") : `top:${MIDDLE * h}px`}`);
    // A pixel of overlap, so that no line shows where two strips meet.
    const face = el("i", "gv-face", `height:${h + (i < STRIPS - 1 ? 1 : 0)}px;background-size:${big.width}px ${big.height}px;background-position:0 ${-i * h}px`);
    face.style.backgroundImage = `url(${JSON.stringify(src)})`;
    if (i === 0) face.classList.add("gv-face--first");
    if (i === STRIPS - 1) face.classList.add("gv-face--last");
    s.append(face);
    if (side) {
      const turn = -side * BEND * (back ? 0.6 : 1);
      swell(s, { transform: `rotateX(${turn}deg)` }, { transform: "rotateX(0deg)" });
      // The light comes from above: the upper part turns into it, the lower part away from it.
      const light = el("b", side < 0 ? "gv-light" : "gv-light gv-light--off");
      face.append(light);
      swell(light, { opacity: (Math.abs(i - MIDDLE) / MIDDLE) * (side < 0 ? 0.2 : 0.42) }, { opacity: 0 });
    }
    on.append(s);
    return s;
  };
  const middle = strip(MIDDLE, tilt);
  for (let i = MIDDLE - 1, on = middle; i >= 0; i--) on = strip(i, on);
  for (let i = MIDDLE + 1, on = middle; i < STRIPS; i++) on = strip(i, on);

  const dx = card.left + card.width / 2 - big.left - big.width / 2;
  const dy = card.top + card.height / 2 - big.top - big.height / 2;
  const small = { transform: `translate3d(${dx}px, ${dy}px, 0px) scale(${card.width / big.width})` };
  const full = { transform: "translate3d(0px, 0px, 0px) scale(1)" };
  all.push(sheet.animate(back ? [full, small] : [small, full], { ...timing, easing: back ? "cubic-bezier(0.5, 0, 0.2, 1)" : "cubic-bezier(0.32, 0.72, 0, 1)" }));
  const lean = Math.max(-11, Math.min(11, dy / 14)) || 5;
  swell(tilt, { transform: `rotateX(${back ? lean * 0.6 : lean}deg) rotateY(${Math.max(-8, Math.min(8, dx / 40)) - 3}deg)` }, { transform: "rotateX(0deg) rotateY(0deg)" });

  air.append(sheet);
  return {
    done: Promise.all(all.map((a) => a.finished)).catch(() => {}),
    turnRound: () => all.forEach((a) => a.reverse()),
    remove: () => sheet.remove(),
  };
}
