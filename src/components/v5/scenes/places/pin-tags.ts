import * as THREE from "three";
import { PINS, PIN_H, footOf, lookAt } from "./places-data";

/** The pins' names and tap targets: HTML over the canvas, kept on their pins. */
export type PinTag = { el: HTMLElement; index: number; w: number; h: number; x: number; y: number; on: boolean };

type Box = { l: number; r: number; t: number; b: number };

export type Pinned = { tags: PinTag[]; /** Where the stage's own button stands. */ taken: Box[] };

export function gatherPins(stage: HTMLElement | null): Pinned {
  if (!stage) return { tags: [], taken: [] };
  const o = stage.getBoundingClientRect();
  const tags = [...stage.querySelectorAll<HTMLElement>("[data-pin]")].map((el) => {
    const name = el.firstElementChild as HTMLElement | null;
    return { el, index: PINS.findIndex((p) => p.id === el.dataset.pin), w: name?.offsetWidth ?? 0, h: name?.offsetHeight ?? 0, x: 0, y: 0, on: false };
  });
  const taken = [...stage.parentElement!.querySelectorAll(":scope > button")].map((el) => {
    const b = el.getBoundingClientRect();
    return { l: b.left - o.left, r: b.right - o.left, t: b.top - o.top, b: b.bottom - o.top };
  });
  return { tags, taken };
}

const v = new THREE.Vector3();
const GAP = 3;
/** From the head's middle to the name, and how much room a head takes. */
const OFF = 17;
const HEAD = 9;

const hit = (a: Box, b: Box) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;

/** Where a name may stand: over its pin's head, to its right, to its left, under it. */
function spots({ x, y, w, h }: PinTag): readonly (readonly [number, number])[] {
  return [
    [x - w / 2, y - OFF - h],
    [x + OFF, y - h / 2],
    [x - OFF - w, y - h / 2],
    [x - w / 2, y + OFF],
  ];
}

/** Puts every tag on its pin's head. A name shows when its relief is the one looked at, in the first free spot. */
export function aimPins({ tags, taken }: Pinned, pick: number, up: boolean, near: number, camera: THREE.PerspectiveCamera, w: number, h: number) {
  const { region, pin: picked } = lookAt(pick, camera.aspect);
  for (const tag of tags) {
    const pin = PINS[tag.index];
    const foot = footOf(pin);
    v.set(foot[0], foot[1] + PIN_H * near, foot[2]).project(camera);
    tag.x = (v.x * 0.5 + 0.5) * w;
    tag.y = (-v.y * 0.5 + 0.5) * h;
    tag.on = up && v.z < 1 && (region === null || region === pin.region);
    tag.el.style.transform = `translate(${tag.x.toFixed(1)}px, ${tag.y.toFixed(1)}px)`;
    tag.el.toggleAttribute("data-on", tag.on);
  }
  const shown = region === null ? [] : tags.filter((t) => t.on && t.x > 4 && t.x < w - 4 && t.y > 4 && t.y < h - 4);
  const heads = shown.map((t): Box => ({ l: t.x - HEAD, r: t.x + HEAD, t: t.y - HEAD, b: t.y + HEAD }));
  const names: Box[] = [...taken];
  const named = new Set<PinTag>();
  // The picked one has the first choice.
  for (const tag of [...shown].sort((a, b) => Number(PINS[b.index].id === picked) - Number(PINS[a.index].id === picked))) {
    for (const [left, top] of spots(tag)) {
      const box: Box = { l: left - GAP, r: left + tag.w + GAP, t: top - GAP, b: top + tag.h + GAP };
      if (box.l < 0 || box.r > w || box.t < 0 || box.b > h || names.some((o) => hit(box, o)) || heads.some((o) => hit(box, o))) continue;
      names.push(box);
      named.add(tag);
      tag.el.style.setProperty("--name", `translate(${(left - tag.x).toFixed(1)}px, ${(top - tag.y).toFixed(1)}px)`);
      break;
    }
  }
  for (const tag of tags) tag.el.toggleAttribute("data-named", named.has(tag));
}
