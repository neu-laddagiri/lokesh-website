/** The phone layout's break (canvas-still.tsx has the same one). */
const WIDE = "(min-width: 761px)";

/**
 * The pen a print is painted with: a canvas's 2D context whose pixels, on a wide screen, stay in ordinary memory
 * (willReadFrequently).
 *
 * A print is painted once and then read by WebGL. Left to itself the browser paints it on the graphics chip and copies
 * it from one context to the other there, in the process that also puts the page on screen: ten milliseconds a card,
 * well over a second for the home page's scenes. Painted here, the chip only takes the finished picture, and the hero
 * shows about a quarter sooner. Phones keep the browser's way: their prints are half the size, it takes them as long
 * either way, and there the page's own thread is the one with no time to spare.
 *
 * A canvas keeps the first context it is asked for, so every painter uses this one. Canvases that are shown on the page
 * themselves do not.
 */
export function pen(canvas: HTMLCanvasElement, settings?: CanvasRenderingContext2DSettings) {
  return canvas.getContext("2d", { ...settings, willReadFrequently: matchMedia(WIDE).matches })!;
}
