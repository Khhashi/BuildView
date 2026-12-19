"use client";

import { useEffect, useRef } from "react";
import type { HeroEdges } from "./hero-scene";

/**
 * The sample building as a turning line drawing. It is decoration only, so it
 * is hidden from screen readers, and it shows nothing if it cannot load.
 */
export function HeroModel() {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    (async () => {
      const [{ drawHero }, response] = await Promise.all([
        import("./hero-scene"),
        fetch("/samples/hero-edges.json"),
      ]);
      if (!response.ok) return;
      const edges = (await response.json()) as HeroEdges;
      if (cancelled || !container.current) return;
      stop = drawHero(container.current, edges);
    })().catch(() => {
      // No WebGL or no network: the panel stays a plain blueprint grid.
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
    />
  );
}
