"use client";

import { useEffect, useRef, useState } from "react";
import { createViewer, type ModelSource, type Viewer } from "./engine";
import { LoadStatus } from "./LoadStatus";
import { describeLoadError, type Status } from "./progress";
import { ObjectDetailsPanel } from "./ObjectDetailsPanel";
import type { Selection } from "./selection";
import { parseClashReport, type Clash, type ClashReport } from "./clash-report";
import { ClashPanel } from "./ClashPanel";
import { ViewerFilters } from "./ViewerFilters";
import { ViewerToolbar } from "./ViewerToolbar";

/** Shows one or more IFC models from the same project in 3D. */
export default function IfcViewer({
  models,
  clashesUrl,
}: {
  models: ModelSource[];
  clashesUrl?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>({
    state: "loading",
    progress: null,
  });
  const [attempt, setAttempt] = useState(0);
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [clashes, setClashes] = useState<ClashReport | null>(null);

  // Clash results are a small JSON file. A missing file just means no list.
  useEffect(() => {
    if (!viewer || !clashesUrl) return;
    let current = true;
    fetch(clashesUrl)
      .then((response) =>
        response.ok ? response.json() : Promise.reject(response.status),
      )
      .then((data) => current && setClashes(parseClashReport(data)))
      .catch((error: unknown) => console.warn("No clash results:", error));
    return () => {
      current = false;
    };
  }, [viewer, clashesUrl]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let dispose: (() => void) | undefined;

    (async () => {
      const viewer = await createViewer(container, { onSelect: setSelection });
      dispose = viewer.dispose;
      if (cancelled) return viewer.dispose();

      for (const [i, model] of models.entries()) {
        await viewer.loadIfc(model, (stage, fraction) => {
          if (cancelled) return;
          const progress = {
            model: model.name,
            index: i + 1,
            count: models.length,
            stage,
            fraction,
          };
          setStatus({ state: "loading", progress });
        });
        if (cancelled) return;
      }
      await viewer.setView("3d");
      if (cancelled) return;
      setStatus({ state: "ready" });
      setViewer(viewer);
    })().catch((error: unknown) => {
      console.error(error);
      if (!cancelled)
        setStatus({ state: "error", message: describeLoadError(error) });
    });

    return () => {
      cancelled = true;
      setViewer(null);
      setSelection(null);
      dispose?.();
    };
  }, [models, attempt]);

  // Escape clears the selection.
  useEffect(() => {
    if (!viewer) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setSelection(null);
      void viewer.select(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewer]);

  function clearSelection() {
    setSelection(null);
    void viewer?.select(null);
  }

  async function showClash(clash: Clash) {
    setSelection(null);
    return viewer ? viewer.showClash(clash.a, clash.b) : false;
  }

  function retry() {
    setStatus({ state: "loading", progress: null });
    setAttempt((n) => n + 1);
  }

  return (
    <div className="relative h-full min-h-[28rem] w-full flex-1 overflow-hidden rounded-lg border border-brand-100 bg-brand-50 dark:border-brand-900 dark:bg-brand-900/20">
      <div
        ref={containerRef}
        className="absolute inset-0"
        aria-label="3D model"
        role="img"
      />
      <LoadStatus status={status} onRetry={retry} />
      {viewer && <ViewerToolbar viewer={viewer} />}
      {viewer && (
        <div className="absolute top-2 left-2 z-10 flex w-72 max-w-[calc(100%-1rem)] flex-col gap-2 max-sm:top-14">
          <ViewerFilters viewer={viewer} />
          {clashes && <ClashPanel report={clashes} onShow={showClash} />}
        </div>
      )}
      {viewer && selection && (
        <ObjectDetailsPanel
          key={`${selection.modelId}:${selection.localId}`}
          selection={selection}
          viewer={viewer}
          onClose={clearSelection}
        />
      )}
    </div>
  );
}
