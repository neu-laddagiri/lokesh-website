import type * as THREE from "three";
import { yieldToMain } from "./hooks";
import { sinceScroll } from "./scrolling";

/*
 * The one line in which every canvas on the page sends its prints to the graphics chip.
 *
 * A print takes the browser's graphics process several milliseconds on an ordinary laptop, and nothing else reaches the
 * screen meanwhile, a scroll included. Sending one per task does not spread that out: the page does not wait for them,
 * so they pile up there, and the course box's two dozen cards stopped a scroll for a third of a second. So only a few
 * are on their way at once, and while the page is being scrolled just one, the next a frame after it has arrived.
 */

let line: Promise<void> = Promise.resolve();
const onTheWay: Promise<void>[] = [];

/** How many prints may be on their way while the page is still: enough that the chip never waits for the next. */
const AT_ONCE = 4;
/** A scroll this recent (ms) counts as still going on. */
const SCROLLING = 250;
/** The longest to wait for one print (ms): a lost context never answers. */
const PATIENCE = 600;

/**
 * Sends the textures that are ready to go (see `sendable`), in turn. Resolves when the last one is there. Stops early
 * once `live()` says the scene has gone.
 */
export async function sendTextures(gl: THREE.WebGLRenderer, textures: Iterable<THREE.Texture>, live: () => boolean = () => true) {
  let last: Promise<void> | undefined;
  for (const t of textures) {
    if (!live()) return;
    if (!sendable(t) || sent(gl, t)) continue;
    const turn = line.then(() => send(gl, t, live));
    line = turn.then(
      () => undefined,
      () => undefined,
    );
    last = (await turn.catch(() => undefined))?.there ?? last;
  }
  await last;
}

/** Every texture the materials under `root` use. */
export function texturesUnder(root: THREE.Object3D) {
  const textures = new Set<THREE.Texture>();
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
      for (const v of Object.values(mat)) if ((v as THREE.Texture | null)?.isTexture) textures.add(v as THREE.Texture);
    }
  });
  return textures;
}

/** A placeholder image a few pixels wide, waiting for its real print. */
export function isStandIn(t: THREE.Texture) {
  const img = t.image as { width?: number; height?: number } | null;
  return !!img && typeof img.width === "number" && typeof img.height === "number" && (img.width <= 4 || img.height <= 4);
}

/**
 * Detail tiles still loading have no image yet; they upload when they arrive. A stand-in a few pixels wide waits for
 * its print: sent, it would fix the texture's size on the GPU and the print could never show.
 */
function sendable(t: THREE.Texture) {
  return !!t.image && t.version > 0 && !isStandIn(t);
}

/** Whether this renderer already has the texture as it is now. */
function sent(gl: THREE.WebGLRenderer, t: THREE.Texture) {
  return (gl.properties.get(t) as { __version?: number }).__version === t.version;
}

/** One print's turn. The next one's comes when this resolves; `there` resolves when this print has arrived. */
async function send(gl: THREE.WebGLRenderer, t: THREE.Texture, live: () => boolean) {
  await yieldToMain();
  while (onTheWay.length >= (scrolling() ? 1 : AT_ONCE)) await onTheWay[0];
  if (!live() || !sendable(t) || sent(gl, t)) return undefined;
  gl.initTexture(t);
  const there = arrived(gl.getContext() as WebGL2RenderingContext).then(() => {
    onTheWay.splice(onTheWay.indexOf(there), 1);
  });
  onTheWay.push(there);
  if (scrolling()) {
    await there;
    await frame();
  }
  return { there };
}

function scrolling() {
  return sinceScroll() < SCROLLING;
}

/** Resolves once the graphics chip has done everything asked of it so far. Asking does not wait. */
function arrived(ctx: WebGL2RenderingContext) {
  const sync = ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!sync) return Promise.resolve();
  ctx.flush();
  const start = performance.now();
  return new Promise<void>((resolve) => {
    const ask = () => {
      if (ctx.isContextLost() || ctx.getSyncParameter(sync, ctx.SYNC_STATUS) === ctx.SIGNALED || performance.now() - start > PATIENCE) {
        ctx.deleteSync(sync);
        resolve();
      } else setTimeout(ask, 2);
    };
    setTimeout(ask, 0);
  });
}

/** The next frame, or a moment later in a tab nobody can see (it has none). */
function frame() {
  return new Promise<void>((resolve) => {
    const late = setTimeout(resolve, 120);
    requestAnimationFrame(() => {
      clearTimeout(late);
      resolve();
    });
  });
}
