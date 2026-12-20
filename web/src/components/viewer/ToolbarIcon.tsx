import type { ReactNode } from "react";

/** Stroke paths for the viewer toolbar, drawn on a 24 × 24 grid. */
export const iconPaths = {
  fit: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
  "3d": "M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5",
  top: "M4 4h16v16H4zM9 9h6v6H9z",
  front: "M4 20h16M6 20V10l6-5 6 5v10M10 20v-5h4v5",
  side: "M4 20h16M7 20V9l9-4v15M16 12h2v8",
  orthographic: "M4 8h16M4 16h16M8 4v16M16 4v16",
  save: "M12 4v11M7 10l5 5 5-5M4 20h16",
} as const;

export type IconName = keyof typeof iconPaths;

/**
 * An icon with a small label that shows on hover and keyboard focus. The
 * button it sits in carries the accessible name, so both are hidden from
 * screen readers.
 */
export function ToolbarIcon({ name, tip }: { name: IconName; tip: ReactNode }) {
  return (
    <>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={iconPaths[name]} />
      </svg>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-full right-0 z-20 mt-1 hidden rounded bg-graphite px-2 py-1 text-xs whitespace-nowrap text-white shadow group-hover:block group-focus-visible:block group-data-[tips=off]/toolbar:hidden!"
      >
        {tip}
      </span>
    </>
  );
}
