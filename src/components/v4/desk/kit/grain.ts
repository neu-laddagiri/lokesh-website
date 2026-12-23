import { pen } from "./pen";

/** Deterministic noise, so every visit prints the same grain. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const tiles = new Map<string, readonly [HTMLCanvasElement, HTMLCanvasElement]>();

/**
 * Paper grain on an opaque print: every pixel lifted or lowered by up to amount / 2, alike on all
 * three channels. Two 256 px noise tiles do it in two fills (the lifts added with "lighter", the
 * drops taken away with "difference", a plain subtraction on any colour darker than the drop is
 * deep) instead of reading the print back and looping over every pixel in script: the Greece
 * map alone was 3.6 million pixels, about a second of main thread on a phone. Drawn in the
 * canvas's own pixels whatever its scale. The region must be opaque: the fills make it so.
 */
export function grain(g: CanvasRenderingContext2D, w: number, h: number, amount: number, seed: number) {
  // One pair of tiles per strength, shared by every print; each print's seed only shifts where the tile starts, so no
  // two line up. (A pair per seed made a fresh 256 px tile for every card: a long task on a phone.)
  const key = String(amount);
  let pair = tiles.get(key);
  if (!pair) {
    const N = 256;
    const r = rng(7919 + amount * 131);
    const lift = document.createElement("canvas");
    const drop = document.createElement("canvas");
    lift.width = lift.height = drop.width = drop.height = N;
    const lg = pen(lift);
    const dg = pen(drop);
    const up = lg.createImageData(N, N);
    const down = dg.createImageData(N, N);
    for (let i = 0; i < up.data.length; i += 4) {
      const n = (r() - 0.5) * amount;
      up.data[i] = up.data[i + 1] = up.data[i + 2] = n > 0 ? n : 0;
      down.data[i] = down.data[i + 1] = down.data[i + 2] = n < 0 ? -n : 0;
      up.data[i + 3] = down.data[i + 3] = 255;
    }
    lg.putImageData(up, 0, 0);
    dg.putImageData(down, 0, 0);
    pair = [lift, drop] as const;
    tiles.set(key, pair);
  }
  const at = rng(seed);
  const shift = new DOMMatrix().translate(Math.floor(at() * 256), Math.floor(at() * 256));
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = "lighter";
  const up = g.createPattern(pair[0], "repeat")!;
  up.setTransform(shift);
  g.fillStyle = up;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = "difference";
  const down = g.createPattern(pair[1], "repeat")!;
  down.setTransform(shift);
  g.fillStyle = down;
  g.fillRect(0, 0, w, h);
  g.restore();
}
