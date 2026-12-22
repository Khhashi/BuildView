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

export async function openPdf(data: ArrayBuffer): Promise<OpenPdf> {
  // pdf.js is large, so it loads only when a PDF is opened.
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
  const loading = pdfjs.getDocument({ data });
  const doc = await loading.promise;
  let drawing: { cancel: () => void } | null = null;

  return {
    pages: doc.numPages,
    async draw(number, canvas, width) {
      drawing?.cancel();
      const page = await doc.getPage(number);
      const unscaled = page.getViewport({ scale: 1 });
      const ratio = window.devicePixelRatio || 1;
      const viewport = page.getViewport({
        scale: (width / unscaled.width) * ratio,
      });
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
      drawing?.cancel();
      void loading.destroy();
    },
  };
}
