"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import {
  ApiError,
  type Drawing,
  type Finding,
  type FindingsApi,
} from "@/lib/findings-api";
import { useKept } from "@/lib/kept";
import { useApi } from "@/lib/use-api";
import { DrawingPins } from "./DrawingPins";
import {
  emptyTracing,
  traceClick,
  TracePanel,
  WallLayer,
  type Tracing,
} from "./WallTracer";
import { WallPreview } from "./WallPreview";
import { toPage, wallBoxes, wallsInMetres } from "./walls";
import { openPdf, type OpenPdf } from "./pdf";
import { anchoredScroll, MAX_ZOOM, MIN_ZOOM, stepZoom } from "./zoom";

type Loaded =
  | { kind: "image"; drawing: Drawing; url: string }
  | { kind: "pdf"; drawing: Drawing; pdf: OpenPdf };

/** The frame's padding (p-4), which does not grow with the zoom. */
const PAD = 16;

const button =
  "rounded-md border border-brand-300 px-2.5 py-1 hover:bg-brand-50 disabled:opacity-50 dark:border-brand-500/50 dark:hover:bg-brand-900/50 aria-pressed:bg-brand-900 aria-pressed:text-white";

const isPage = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 1;
const isText = (v: unknown): v is string => typeof v === "string";
const isZoom = (v: unknown): v is number =>
  typeof v === "number" && v >= MIN_ZOOM && v <= MAX_ZOOM;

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
  // Kept apart from `problem`, so a later page that draws fine clears it.
  const [drawProblem, setDrawProblem] = useState(false);
  // Page and zoom stay after a reload, for each drawing.
  const [keptPage, setPage] = useKept(`drawing:${id}:page`, 1, isPage);
  const pages = loaded?.kind === "pdf" ? loaded.pdf.pages : 1;
  // A kept page past the end (the file changed) shows the last page.
  const page = Math.min(keptPage, pages);
  // The PDF page now on the canvas: pins follow it, not the page asked for.
  const [drawn, setDrawn] = useState<{ pdf: OpenPdf; page: number } | null>(
    null,
  );
  const [findings, setFindings] = useState<Finding[]>([]);
  // Editors can pin a new finding: switch on "Pin a finding", then click a spot.
  const [canEdit, setCanEdit] = useState(false);
  const [placing, setPlacing] = useState(false);
  // Tracing walls on a floor plan, for this page only.
  const [tracing, setTracing] = useState<Tracing | null>(null);
  // A cursor for placing trace points by keyboard (fraction of the drawing).
  const [cursor, setCursor] = useState({ x: 0.5, y: 0.5 });
  const [show3d, setShow3d] = useState(false);
  // Kept the same between renders, so the 3D view is only built again when
  // the walls change.
  const boxes = useMemo(
    () => (tracing?.scale ? wallBoxes(tracing.walls, tracing.scale) : []),
    [tracing?.walls, tracing?.scale],
  );
  // Height / width of the drawing, so traced lengths are true both ways.
  const [aspect, setAspect] = useState(1);
  // Where the new pin goes, on the page that was shown when it was placed.
  const [draft, setDraft] = useState<{
    page: number;
    x: number;
    y: number;
  } | null>(null);
  const [saveProblem, setSaveProblem] = useState<string | null>(null);
  // A title not saved yet stays after a reload.
  const [title, setTitle] = useKept(`drawing:${id}:title`, "", isText);
  const [saving, setSaving] = useState(false);
  const [newest, setNewest] = useState<number | null>(null);
  const sheet = useRef<HTMLDivElement>(null);
  // 1 fits the page to the view's width; the view scrolls when it is larger.
  const [zoom, setZoom] = useKept(`drawing:${id}:zoom`, 1, isZoom);
  const [fitWidth, setFitWidth] = useState(0);
  const drag = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
    moved: boolean;
  } | null>(null);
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

  // Findings pinned to this drawing, and whether this person may add one.
  // Without them the drawing still shows.
  useEffect(() => {
    let current = true;
    api
      .list(slug)
      // Keeps findings made here before the list arrived.
      .then(
        (list) =>
          current &&
          setFindings((mine) => [
            ...mine.filter((f) => !list.some((l) => l.number === f.number)),
            ...list,
          ]),
      )
      .catch(() => {});
    api
      .project(slug)
      .then((p) => current && setCanEdit(p.role !== "viewer"))
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [api, slug]);

  async function savePin() {
    if (!draft || !title.trim()) return;
    setSaving(true);
    setSaveProblem(null);
    try {
      const made = await api.create(slug, {
        title: title.trim(),
        pin: { drawing_id: id, ...draft },
      });
      setFindings((list) => [made, ...list]);
      setNewest(made.number);
      setDraft(null);
      setTitle("");
      setPlacing(false);
    } catch (e) {
      setSaveProblem(
        e instanceof ApiError ? e.message : "Could not save the finding.",
      );
    } finally {
      setSaving(false);
    }
  }
  const shownPage =
    loaded?.kind === "image"
      ? 1
      : loaded && drawn?.pdf === loaded.pdf
        ? drawn.page
        : null;
  /** Adds a trace point at a fraction of the drawing (0–1 both ways). */
  function addTracePoint(x: number, y: number) {
    const rect = sheet.current?.getBoundingClientRect();
    if (!tracing || !rect || !rect.width) return;
    const ratio = rect.height / rect.width;
    setAspect(ratio);
    setTracing(traceClick(tracing, toPage(x, y, ratio)));
  }
  /** Saves the traced walls as the next Architecture version. */
  async function saveTraced(height: number, thickness: number) {
    if (!tracing?.scale) throw new Error("Set the scale first.");
    const version = await api.saveTraced(slug, {
      walls: wallsInMetres(tracing.walls, tracing.scale),
      height,
      thickness,
      drawing_name: loaded?.drawing.name ?? "floor plan",
    });
    return {
      href: `/projects/${slug}/model`,
      label: `${version.system} version ${version.version}`,
    };
  }
  const pinned = findings.filter(
    (f) => f.pin?.drawing_id === id && f.pin.page === shownPage,
  );

  // The width that fits the page: the frame's width without its padding.
  useEffect(() => {
    const box = frame.current;
    if (!box) return;
    const sizes = new ResizeObserver(() =>
      setFitWidth(Math.max(box.clientWidth - 2 * PAD, 100)),
    );
    sizes.observe(box);
    return () => sizes.disconnect();
  }, [loaded]);

  // Draw the PDF page at the zoomed size, so it stays sharp.
  useEffect(() => {
    if (loaded?.kind !== "pdf" || !canvas.current || !fitWidth) return;
    const pdf = loaded.pdf;
    void pdf.draw(page, canvas.current, fitWidth * zoom).then(
      () => {
        setDrawProblem(false);
        setDrawn({ pdf, page });
      },
      () => setDrawProblem(true),
    );
  }, [loaded, page, fitWidth, zoom]);

  // Ctrl + scroll (and pinch on a trackpad) zooms around the pointer. The
  // listener is not passive, so the browser does not zoom the whole page too.
  const onWheel = useEffectEvent((event: WheelEvent, box: HTMLElement) => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    const rect = box.getBoundingClientRect();
    zoomTo(stepZoom(zoom, event.deltaY < 0 ? 1 : -1), {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    });
  });
  useEffect(() => {
    const box = frame.current;
    if (!box) return;
    const listener = (event: WheelEvent) => onWheel(event, box);
    box.addEventListener("wheel", listener, { passive: false });
    return () => box.removeEventListener("wheel", listener);
  }, [loaded]);

  /** Zooms to `next`, keeping the point under the pointer (or the middle) still. */
  function zoomTo(next: number, point?: { x: number; y: number }) {
    const box = frame.current;
    if (!box || next === zoom) return;
    const at = point ?? { x: box.clientWidth / 2, y: box.clientHeight / 2 };
    const scroll = anchoredScroll(
      { left: box.scrollLeft, top: box.scrollTop },
      at,
      zoom,
      next,
      PAD,
    );
    setZoom(next);
    requestAnimationFrame(() => box.scrollTo(scroll));
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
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
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            className={button}
            aria-pressed={tracing !== null}
            // Only once the page asked for is on screen, so points match it.
            disabled={saving || (!tracing && shownPage !== page)}
            onClick={() => {
              setTracing(tracing ? null : emptyTracing);
              setPlacing(false);
              setDraft(null);
            }}
          >
            Trace walls
          </button>
          {canEdit && (
            <button
              type="button"
              className={button}
              aria-pressed={placing}
              disabled={saving}
              onClick={() => {
                setPlacing(!placing);
                setDraft(null);
                setTracing(null);
              }}
            >
              {placing ? "Click the drawing…" : "Pin a finding"}
            </button>
          )}
          {placing && !draft && shownPage !== null && (
            // For the keyboard: start in the middle, then move with arrows.
            <button
              type="button"
              className={button}
              onClick={() => setDraft({ page: shownPage, x: 0.5, y: 0.5 })}
            >
              Place in the middle
            </button>
          )}
          <button
            type="button"
            className={button}
            aria-label="Zoom out"
            onClick={() => zoomTo(stepZoom(zoom, -1))}
          >
            −
          </button>
          <span className="w-12 text-center tabular-nums" aria-live="polite">
            {Math.round(zoom * 100)} %
          </span>
          <button
            type="button"
            className={button}
            aria-label="Zoom in"
            onClick={() => zoomTo(stepZoom(zoom, 1))}
          >
            +
          </button>
          <button type="button" className={button} onClick={() => zoomTo(1)}>
            Fit width
          </button>
        </div>
        {pages > 1 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              className={button}
              disabled={page <= 1}
              onClick={() => {
                setPage(page - 1);
                setTracing(null);
              }}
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
              onClick={() => {
                setPage(page + 1);
                setTracing(null);
              }}
            >
              Next page
            </button>
          </div>
        )}
      </div>
      {tracing && (
        <TracePanel
          tracing={tracing}
          onChange={setTracing}
          onShow3d={() => setShow3d(true)}
        />
      )}
      {show3d && tracing?.scale && (
        <WallPreview
          boxes={boxes}
          onClose={() => setShow3d(false)}
          onSave={canEdit ? saveTraced : undefined}
        />
      )}
      <div
        ref={frame}
        className={`min-h-0 flex-1 overflow-auto bg-brand-50 p-4 dark:bg-slate-950 ${placing || tracing ? "cursor-crosshair" : zoom > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}
        // Drag to pan.
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          const box = event.currentTarget;
          drag.current = {
            x: event.clientX,
            y: event.clientY,
            left: box.scrollLeft,
            top: box.scrollTop,
            moved: false,
          };
          box.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          const dx = event.clientX - drag.current.x;
          const dy = event.clientY - drag.current.y;
          if (Math.hypot(dx, dy) > 4) drag.current.moved = true;
          event.currentTarget.scrollTo({
            left: drag.current.left - (event.clientX - drag.current.x),
            top: drag.current.top - (event.clientY - drag.current.y),
          });
        }}
        onPointerUp={(event) => {
          // A click without a drag, while placing, puts the pin there.
          const clicked = drag.current && !drag.current.moved;
          drag.current = null;
          const rect = sheet.current?.getBoundingClientRect();
          if (!(placing || tracing) || saving || !clicked || !rect) return;
          const x = (event.clientX - rect.left) / rect.width;
          const y = (event.clientY - rect.top) / rect.height;
          if (x < 0 || x > 1 || y < 0 || y > 1) return;
          if (tracing) {
            if (shownPage === page) addTracePoint(x, y);
          } else if (shownPage !== null) setDraft({ page: shownPage, x, y });
        }}
        onPointerCancel={() => (drag.current = null)}
      >
        {problem && <p role="alert">{problem}</p>}
        {!problem && drawProblem && (
          <p role="alert">Could not draw this page.</p>
        )}
        {!loaded && !problem && <p className="opacity-75">Loading…</p>}
        {loaded && (
          // Exactly as large as the drawing, so pins sit where they belong.
          <div ref={sheet} className="relative mx-auto w-fit">
            {loaded.kind === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element -- a private, short-lived link
              <img
                src={loaded.url}
                alt={loaded.drawing.name}
                draggable={false}
                style={fitWidth ? { width: fitWidth * zoom } : undefined}
                className="block max-w-none bg-white shadow-sm select-none"
              />
            ) : (
              <canvas
                ref={canvas}
                role="img"
                aria-label={`${loaded.drawing.name}, page ${page} of ${pages}`}
                className="block bg-white shadow-sm"
              />
            )}
            <DrawingPins slug={slug} findings={pinned} initiallyOpen={newest} />
            {tracing && <WallLayer tracing={tracing} aspect={aspect} />}
            {tracing && shownPage === page && (
              <button
                type="button"
                aria-label="Trace cursor: move with the arrow keys, press Enter to add a point"
                onPointerDown={(event) => event.stopPropagation()}
                onPointerUp={(event) => event.stopPropagation()}
                onClick={() => addTracePoint(cursor.x, cursor.y)}
                onKeyDown={(event) => {
                  const step = event.shiftKey ? 0.05 : 0.005;
                  const move = {
                    ArrowLeft: [-step, 0],
                    ArrowRight: [step, 0],
                    ArrowUp: [0, -step],
                    ArrowDown: [0, step],
                  }[event.key];
                  if (!move) return;
                  event.preventDefault();
                  const clamp = (v: number) => Math.min(1, Math.max(0, v));
                  setCursor({
                    x: clamp(cursor.x + move[0]!),
                    y: clamp(cursor.y + move[1]!),
                  });
                }}
                style={{
                  left: `${cursor.x * 100}%`,
                  top: `${cursor.y * 100}%`,
                }}
                className="absolute z-10 size-5 -translate-1/2 rounded-full border-2 border-signal opacity-0 focus-visible:opacity-100"
              />
            )}
            {draft && draft.page === shownPage && (
              <button
                type="button"
                aria-label="Pin position: move it with the arrow keys"
                onPointerDown={(event) => event.stopPropagation()}
                onKeyDown={(event) => {
                  const step = event.shiftKey ? 0.05 : 0.01;
                  const move = {
                    ArrowLeft: [-step, 0],
                    ArrowRight: [step, 0],
                    ArrowUp: [0, -step],
                    ArrowDown: [0, step],
                  }[event.key];
                  if (!move || saving) return;
                  event.preventDefault();
                  const clamp = (v: number) => Math.min(1, Math.max(0, v));
                  setDraft({
                    ...draft,
                    x: clamp(draft.x + move[0]!),
                    y: clamp(draft.y + move[1]!),
                  });
                }}
                style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%` }}
                className="absolute z-10 size-4 -translate-1/2 rounded-full border-2 border-white bg-signal shadow"
              />
            )}
            {draft && draft.page === shownPage && (
              <form
                aria-label="New finding"
                onPointerDown={(event) => event.stopPropagation()}
                onPointerUp={(event) => event.stopPropagation()}
                onSubmit={(event) => {
                  event.preventDefault();
                  void savePin();
                }}
                style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%` }}
                className={`absolute z-10 flex w-64 ${draft.x < 0.5 ? "" : "-translate-x-full"} flex-col gap-2 rounded-md bg-white p-3 text-sm shadow-lg dark:bg-slate-900`}
              >
                <input
                  aria-label="What is wrong here?"
                  placeholder="What is wrong here?"
                  required
                  autoFocus
                  maxLength={200}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  className="rounded-md border border-brand-500 bg-transparent px-2 py-1.5"
                />
                {saveProblem && <p role="alert">{saveProblem}</p>}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    className={button}
                    disabled={saving}
                    onClick={() => {
                      setDraft(null);
                      setTitle("");
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-md bg-brand-900 px-2.5 py-1 font-medium text-white disabled:opacity-60"
                  >
                    {saving ? "Saving…" : "Save finding"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
