import { FileLoader, ImageLoader } from "three";

/*
 * A phone that moves from wifi to cellular, or a train that enters a tunnel, drops whatever was downloading. A dropped
 * file is asked for again, twice, and only once the browser is back online; after that its scene gives up and the
 * chapter falls back (scene-guard.tsx).
 */

/** How long before the second try and the third, in ms. */
const WAITS = [700, 2500];

/** The server answered, and the answer is no: asking again would not change it. */
function refused(e: unknown) {
  const status = (e as { response?: { status?: number } } | null)?.response?.status ?? 0;
  return status >= 400 && status < 500 && status !== 408 && status !== 429;
}

function later(go: () => void, ms: number) {
  const wait = () => window.setTimeout(go, ms);
  if (navigator.onLine === false) addEventListener("online", wait, { once: true });
  else wait();
}

/** A file's bytes, asked for again when the connection drops it. */
export async function fetchBytes(url: string): Promise<ArrayBuffer> {
  for (let tries = 0; ; tries++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw Object.assign(new Error(`${url}: ${r.status}`), { response: r });
      return await r.arrayBuffer();
    } catch (e) {
      if (tries >= WAITS.length || refused(e)) throw e;
      await new Promise<void>((go) => later(go, WAITS[tries]));
    }
  }
}

/** Asks, and asks again after a dropped connection; `gaveUp` hears about it only when that didn't help. */
function again(ask: (failed: (e: unknown) => void) => void, gaveUp?: (e: unknown) => void) {
  let tries = 0;
  const go = () =>
    ask((e) => {
      if (tries >= WAITS.length || refused(e)) gaveUp?.(e);
      else later(go, WAITS[tries++]);
    });
  go();
}

/*
 * Every model comes through three's FileLoader (drei's useGLTF, and its preload) and every picture through its
 * ImageLoader (useTexture, TextureLoader). Both give up at the first dropped connection, and the failure is then
 * remembered for the rest of the visit. The retry goes in here, once, instead of around each of the thirty places that
 * load something.
 */
const file = FileLoader.prototype.load;
FileLoader.prototype.load = function (this: FileLoader, url, onLoad, onProgress, onError) {
  again((failed) => file.call(this, url, onLoad, onProgress, failed), onError);
};

const image = ImageLoader.prototype.load;
ImageLoader.prototype.load = function (this: ImageLoader, url, onLoad, onProgress, onError) {
  let first: HTMLImageElement | undefined;
  again((failed) => {
    const img = image.call(this, url, onLoad, onProgress, failed);
    first ??= img;
  }, onError);
  return first!;
};
