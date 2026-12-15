"use client";

import { useEffect, useRef, useState } from "react";
import { createViewer, type ModelSource } from "./engine";

type Status =
  | { state: "loading" }
  | { state: "ready" }
  | { state: "error"; message: string };

/** Shows one or more IFC models from the same project in 3D. */
export default function IfcViewer({ models }: { models: ModelSource[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>({ state: "loading" });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let dispose: (() => void) | undefined;

    (async () => {
      const viewer = await createViewer(container);
      dispose = viewer.dispose;
      if (cancelled) return viewer.dispose();

      for (const model of models) {
        await viewer.loadIfc(model);
        if (cancelled) return;
      }
      await viewer.fitAll();
      if (!cancelled) setStatus({ state: "ready" });
    })().catch((error: unknown) => {
      if (cancelled) return;
      const message = error instanceof Error ? error.message : String(error);
      setStatus({ state: "error", message });
    });

    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [models]);

  return (
    <div className="relative h-full min-h-[24rem] w-full overflow-hidden rounded-lg border border-brand-100 bg-brand-50 dark:border-brand-900 dark:bg-brand-900/20">
      <div
        ref={containerRef}
        className="absolute inset-0"
        aria-label="3D model"
        role="img"
      />
      {status.state !== "ready" && (
        <p
          role={status.state === "error" ? "alert" : "status"}
          className="absolute inset-x-4 top-4 rounded-md bg-white/90 px-3 py-2 text-sm shadow-sm dark:bg-slate-900/90"
        >
          {status.state === "loading"
            ? "Loading model…"
            : `The model could not be loaded. ${status.message}`}
        </p>
      )}
    </div>
  );
}
