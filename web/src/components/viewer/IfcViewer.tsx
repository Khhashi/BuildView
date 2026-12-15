"use client";

import { useEffect, useRef, useState } from "react";
import { createViewer, type ModelSource, type Viewer } from "./engine";
import { LoadStatus } from "./LoadStatus";
import { describeLoadError, type Status } from "./progress";
import { ViewerToolbar } from "./ViewerToolbar";

/** Shows one or more IFC models from the same project in 3D. */
export default function IfcViewer({ models }: { models: ModelSource[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>({
    state: "loading",
    progress: null,
  });
  const [attempt, setAttempt] = useState(0);
  const [viewer, setViewer] = useState<Viewer | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let dispose: (() => void) | undefined;

    (async () => {
      const viewer = await createViewer(container);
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
      dispose?.();
    };
  }, [models, attempt]);

  function retry() {
    setStatus({ state: "loading", progress: null });
    setAttempt((n) => n + 1);
  }

  return (
    <div className="relative h-full min-h-[24rem] w-full overflow-hidden rounded-lg border border-brand-100 bg-brand-50 dark:border-brand-900 dark:bg-brand-900/20">
      <div
        ref={containerRef}
        className="absolute inset-0"
        aria-label="3D model"
        role="img"
      />
      <LoadStatus status={status} onRetry={retry} />
      {viewer && <ViewerToolbar viewer={viewer} />}
    </div>
  );
}
