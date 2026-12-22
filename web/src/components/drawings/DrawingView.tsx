"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ApiError, type Drawing, type FindingsApi } from "@/lib/findings-api";
import { useApi } from "@/lib/use-api";
import { openPdf, type OpenPdf } from "./pdf";

type Loaded =
  | { kind: "image"; drawing: Drawing; url: string }
  | { kind: "pdf"; drawing: Drawing; pdf: OpenPdf };

const button =
  "rounded-md border border-brand-300 px-2.5 py-1 hover:bg-brand-50 disabled:opacity-50 dark:border-brand-500/50 dark:hover:bg-brand-900/50";

/** One drawing of a project: a PDF page by page, or an image. */
export function DrawingView({
  slug,
  id,
  api: given,
}: {
  slug: string;
  id: string;
  api?: FindingsApi;
}) {
  const api = useApi(given);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let current = true;
    let pdf: OpenPdf | undefined;
    void (async () => {
      try {
        const drawing = (await api.drawings(slug)).find((d) => d.id === id);
        if (!drawing)
          throw new ApiError(
            "not-found",
            "This drawing is not in the project.",
          );
        const { url } = await api.drawingLink(slug, id);
        if (drawing.content_type !== "application/pdf") {
          if (current) {
            setLoaded({ kind: "image", drawing, url });
            setProblem(null);
          }
          return;
        }
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        pdf = await openPdf(await response.arrayBuffer());
        if (current) {
          setLoaded({ kind: "pdf", drawing, pdf });
          setProblem(null);
        } else pdf.close();
      } catch (e) {
        if (current)
          setProblem(
            e instanceof ApiError ? e.message : "Could not open the drawing.",
          );
      }
    })();
    return () => {
      current = false;
      pdf?.close();
      // The closed PDF must not be drawn again if this page comes back into
      // view (Next keeps hidden pages); the next load replaces it.
      if (pdf) setLoaded(null);
    };
  }, [api, slug, id]);

  // Draw the PDF page to the frame's width, again when the frame resizes.
  useEffect(() => {
    if (loaded?.kind !== "pdf" || !frame.current || !canvas.current) return;
    const box = frame.current;
    const target = canvas.current;
    // The frame's width without its padding (p-4 on each side).
    const draw = () =>
      void loaded.pdf
        .draw(page, target, Math.max(box.clientWidth - 32, 100))
        .catch(() => setProblem("Could not draw this page."));
    const sizes = new ResizeObserver(draw);
    sizes.observe(box);
    return () => sizes.disconnect();
  }, [loaded, page]);

  const pages = loaded?.kind === "pdf" ? loaded.pdf.pages : 1;

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex min-h-11 flex-wrap items-center gap-2 border-b border-brand-100 bg-white px-4 py-1.5 text-sm dark:border-blueprint-line dark:bg-blueprint">
        <Link
          href={`/projects/${slug}`}
          className="underline-offset-4 hover:underline"
        >
          ← Project
        </Link>
        <span aria-hidden="true" className="text-brand-300">
          /
        </span>
        <h1 className="truncate font-semibold">
          {loaded?.drawing.name ?? "Drawing"}
        </h1>
        {pages > 1 && (
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              className={button}
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Previous page
            </button>
            <span aria-live="polite">
              Page {page} of {pages}
            </span>
            <button
              type="button"
              className={button}
              disabled={page >= pages}
              onClick={() => setPage(page + 1)}
            >
              Next page
            </button>
          </div>
        )}
      </div>
      <div
        ref={frame}
        className="flex-1 overflow-auto bg-brand-50 p-4 dark:bg-slate-950"
      >
        {problem && <p role="alert">{problem}</p>}
        {!loaded && !problem && <p className="opacity-75">Loading…</p>}
        {loaded?.kind === "image" && (
          // eslint-disable-next-line @next/next/no-img-element -- a private, short-lived link
          <img
            src={loaded.url}
            alt={loaded.drawing.name}
            className="mx-auto max-w-full bg-white shadow-sm"
          />
        )}
        {loaded?.kind === "pdf" && (
          <canvas
            ref={canvas}
            role="img"
            aria-label={`${loaded.drawing.name}, page ${page} of ${pages}`}
            className="mx-auto block bg-white shadow-sm"
          />
        )}
      </div>
    </div>
  );
}
