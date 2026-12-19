"use client";

import { useEffect, useRef, useState } from "react";
import type { flatDrawing, HeroEdges } from "./hero-scene";

type Flat = ReturnType<typeof flatDrawing> & {
  colours: Record<string, string>;
};

/**
 * The sample building as a turning line drawing. It is decoration only, so it
 * is hidden from screen readers, and it shows nothing if it cannot load.
 */
export function HeroModel() {
  const container = useRef<HTMLDivElement>(null);
  const [flat, setFlat] = useState<Flat | null>(null);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    (async () => {
      const [{ drawHero, flatDrawing, SYSTEM_COLOURS }, response] =
        await Promise.all([
          import("./hero-scene"),
          fetch("/samples/hero-edges.json"),
        ]);
      if (!response.ok) return;
      const edges = (await response.json()) as HeroEdges;
      if (cancelled || !container.current) return;
      try {
        stop = drawHero(container.current, edges);
      } catch {
        // No WebGL: show the same drawing, standing still, as an SVG.
        setFlat({ ...flatDrawing(edges), colours: SYSTEM_COLOURS });
      }
    })().catch(() => {
      // No network: the panel stays a plain blueprint grid.
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  return (
    <div
      ref={container}
      aria-hidden="true"
      data-testid="hero-model"
      className="h-72 w-full sm:h-96 lg:h-[28rem]"
    >
      {flat && (
        <svg
          viewBox={flat.viewBox}
          className="h-full w-full"
          fill="none"
          strokeWidth={1}
          strokeOpacity={0.8}
        >
          {Object.entries(flat.lines).map(([system, d]) => (
            <path
              vectorEffect="non-scaling-stroke"
              key={system}
              d={d}
              stroke={flat.colours[system] ?? "#e3eaf1"}
            />
          ))}
        </svg>
      )}
    </div>
  );
}
