/** A PDF opened with pdf.js, which draws its pages in the browser. */
export type OpenPdf = {
  pages: number;
  /** Draws a page (from 1) to fit `width` CSS pixels, sharp on this screen. */
  draw: (
    page: number,
    canvas: HTMLCanvasElement,
    width: number,
  ) => Promise<void>;
  close: () => void;
};

/** Canvas limits that hold in current browsers (Safari is the smallest). */
const MAX_SIDE = 16384;
const MAX_AREA = 16_777_216;

export async function openPdf(data: ArrayBuffer): Promise<OpenPdf> {
  // pdf.js is large, so it loads only when a PDF is opened.
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
  // Decoders, colour profiles, character maps and fonts that some PDFs need,
  // copied to public/vendor/pdfjs by scripts/copy-viewer-assets.mjs.
  const vendor = "/vendor/pdfjs";
  const loading = pdfjs.getDocument({
    data,
    wasmUrl: `${vendor}/wasm/`,
    iccUrl: `${vendor}/iccs/`,
    cMapUrl: `${vendor}/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${vendor}/standard_fonts/`,
  });
  let doc;
  try {
    doc = await loading.promise;
  } catch (error) {
    // A file that starts like a PDF but is not one: stop the worker too.
    void loading.destroy();
    throw error;
  }
  let drawing: { cancel: () => void } | null = null;
  // Counts draws, so a slow one cannot start after a newer one (pdf.js refuses
  // two renders on one canvas at once).
  let generation = 0;
  let closed = false;

  return {
    pages: doc.numPages,
    async draw(number, canvas, width) {
      if (closed) return;
      const mine = ++generation;
      drawing?.cancel();
      let page;
      try {
        page = await doc.getPage(number);
      } catch (error) {
        // Closed while waiting: nothing to draw, and nothing went wrong.
        if (closed) return;
        throw error;
      }
      if (mine !== generation || closed) return;
      drawing?.cancel();
      const unscaled = page.getViewport({ scale: 1 });
      const scale = width / unscaled.width;
      // Browsers refuse very large canvases, so at high zoom the page is
      // drawn with fewer pixels per CSS pixel rather than not at all.
      const ratio = Math.min(
        window.devicePixelRatio || 1,
        MAX_SIDE / (unscaled.width * scale),
        MAX_SIDE / (unscaled.height * scale),
        Math.sqrt(MAX_AREA / (unscaled.width * unscaled.height * scale ** 2)),
      );
      const viewport = page.getViewport({ scale: scale * ratio });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${Math.floor(viewport.width / ratio)}px`;
      const task = page.render({ canvas, viewport });
      drawing = task;
      try {
        await task.promise;
      } catch (error) {
        // A newer draw cancelled this one.
        if ((error as { name?: string }).name !== "RenderingCancelledException")
          throw error;
      }
    },
    close() {
      closed = true;
      generation += 1;
      drawing?.cancel();
      void loading.destroy();
    },
  };
}
