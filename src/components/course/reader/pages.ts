/** A document's pages, drawn from the PDF itself by pdf.js, which loads with the first document opened. */
import type { PDFWorker } from "pdfjs-dist";

export type Drawing = { done: Promise<HTMLCanvasElement>; stop: () => void };
export type Doc = {
  /** Page n as a canvas of this many pixels. */
  draw(n: number, width: number, height: number): Drawing;
  /** What page n says, for a screen reader. */
  text(n: number): Promise<string>;
  close(): void;
};

type Reads = { pdfjs: typeof import("pdfjs-dist"); worker: PDFWorker };
let reads: Promise<Reads> | null = null;

/** pdf.js and its worker, once for all the documents opened on a page. */
export function prepare(): Promise<Reads> {
  // The legacy build runs in browsers a few years old too.
  reads ??= import("pdfjs-dist/legacy/build/pdf.mjs").then(
    (pdfjs) => {
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
      return { pdfjs, worker: new pdfjs.PDFWorker() };
    },
    (error: unknown) => {
      reads = null;
      throw error;
    },
  );
  return reads;
}

export async function openDoc(href: string): Promise<Doc> {
  const { pdfjs, worker } = await prepare();
  // Only the parts of the file that the open pages need: one of the slide decks is 23 MB. The processor draws them: on
  // the graphics card, large text lost letters (enableHWA).
  const task = pdfjs.getDocument({ url: href, worker, disableAutoFetch: true, disableStream: true, rangeChunkSize: 1 << 18, enableHWA: false, verbosity: 0 });
  const pdf = await task.promise;
  return {
    draw(n, width, height) {
      let render: { promise: Promise<void>; cancel: () => void } | null = null;
      let stopped = false;
      const done = (async () => {
        const page = await pdf.getPage(n);
        if (stopped) throw new Error("stopped");
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        render = page.render({ canvas, viewport: page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width }) });
        await render.promise;
        return canvas;
      })();
      return {
        done,
        stop() {
          stopped = true;
          render?.cancel();
        },
      };
    },
    async text(n) {
      const { items } = await (await pdf.getPage(n)).getTextContent();
      return items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join("");
    },
    close: () => void task.destroy(),
  };
}
