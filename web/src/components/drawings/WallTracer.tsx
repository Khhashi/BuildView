"use client";

import { useState } from "react";
import {
  distance,
  formatLength,
  lengthInMetres,
  scaleFrom,
  snap,
  straighten,
  type Point,
  type Scale,
  type Wall,
} from "./walls";

export type Tracing = {
  scale: Scale | null;
  walls: Wall[];
  /** Points clicked for the scale line, or the start of the next wall. */
  pending: Point[];
  /** The scale line, waiting for its real length. */
  scaleLine: [Point, Point] | null;
};

export const emptyTracing: Tracing = {
  scale: null,
  walls: [],
  pending: [],
  scaleLine: null,
};

/** The next state after a click at `point` (page units). */
export function traceClick(state: Tracing, point: Point): Tracing {
  if (!state.scale) {
    if (state.scaleLine) return state;
    const pending = [...state.pending, point];
    return pending.length === 2
      ? { ...state, pending: [], scaleLine: [pending[0]!, pending[1]!] }
      : { ...state, pending };
  }
  const start = state.pending[0];
  // A corner that was clicked wins; otherwise keep the wall straight.
  const corner = snap(point, state.walls);
  const at =
    corner !== point
      ? corner
      : snap(start ? straighten(start, point) : point, state.walls);
  // Clicking the last point again (or a point on it) ends the chain.
  if (start && distance(start, at) < 0.003) return { ...state, pending: [] };
  return start
    ? { ...state, walls: [...state.walls, { a: start, b: at }], pending: [at] }
    : { ...state, pending: [at] };
}

/**
 * Takes back the last step: a corner that starts a new line, else the last
 * wall, so drawing goes on from where that wall began.
 */
export function undo(state: Tracing): Tracing {
  const last = state.walls.at(-1);
  const start = state.pending[0];
  const continues = !!start && !!last && distance(start, last.b) < 1e-9;
  if (start && !continues) return { ...state, pending: [] };
  if (!last) return state;
  return { ...state, walls: state.walls.slice(0, -1), pending: [last.a] };
}

/** Lines and lengths over the drawing. The parent is the size of the drawing. */
export function WallLayer({
  tracing,
  aspect,
}: {
  tracing: Tracing;
  aspect: number;
}) {
  const { scale, walls, pending, scaleLine } = tracing;
  const pct = (p: Point) => ({
    left: `${p.x * 100}%`,
    top: `${(p.y / aspect) * 100}%`,
  });
  return (
    <>
      <svg
        aria-hidden="true"
        viewBox={`0 0 1 ${aspect}`}
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        {scaleLine && (
          <line
            x1={scaleLine[0].x}
            y1={scaleLine[0].y}
            x2={scaleLine[1].x}
            y2={scaleLine[1].y}
            stroke="#e8a317"
            strokeWidth={3}
            strokeDasharray="6 4"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {walls.map((wall, i) => (
          <line
            key={i}
            x1={wall.a.x}
            y1={wall.a.y}
            x2={wall.b.x}
            y2={wall.b.y}
            stroke="#16324f"
            strokeOpacity={0.8}
            strokeWidth={6}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      {pending.map((p, i) => (
        <span
          key={i}
          aria-hidden="true"
          style={pct(p)}
          className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-signal"
        />
      ))}
      {scale &&
        walls.map((wall, i) => (
          <span
            key={i}
            style={pct({
              x: (wall.a.x + wall.b.x) / 2,
              y: (wall.a.y + wall.b.y) / 2,
            })}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded bg-white/90 px-1 text-xs font-medium tabular-nums shadow-sm dark:bg-slate-900/90"
          >
            {formatLength(lengthInMetres(wall, scale))}
          </span>
        ))}
    </>
  );
}

/** The steps, the scale form, and undo and clear, beside the drawing. */
export function TracePanel({
  tracing,
  onChange,
  onShow3d,
}: {
  tracing: Tracing;
  onChange: (next: Tracing) => void;
  /** Shows the walls in 3D. */
  onShow3d?: () => void;
}) {
  const [metres, setMetres] = useState("");
  const [scaleProblem, setScaleProblem] = useState<string | null>(null);
  const { scale, walls, scaleLine } = tracing;
  const total = scale
    ? walls.reduce((sum, wall) => sum + lengthInMetres(wall, scale), 0)
    : 0;

  return (
    <div
      role="region"
      aria-label="Trace walls"
      onPointerDown={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
      className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-brand-100 bg-signal/10 px-4 py-2 text-sm dark:border-blueprint-line"
    >
      {!scale && !scaleLine && (
        <p>
          <strong>1. Scale.</strong> Click both ends of a length you know, such
          as a dimension line.
        </p>
      )}
      {!scale && scaleLine && (
        <form
          className="flex flex-wrap items-center gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const next = scaleFrom(
              scaleLine[0],
              scaleLine[1],
              Number(metres.replace(",", ".")),
            );
            if (next) {
              setScaleProblem(null);
              onChange({ ...tracing, scale: next, scaleLine: null });
            } else
              setScaleProblem(
                distance(scaleLine[0], scaleLine[1]) < 0.002
                  ? "The line is too short. Draw it again over a longer length."
                  : "Enter a length above 0, such as 2.4.",
              );
          }}
        >
          <label className="flex items-center gap-2">
            Real length
            <input
              inputMode="decimal"
              required
              autoFocus
              value={metres}
              onChange={(event) => setMetres(event.target.value)}
              className="w-20 rounded-md border border-brand-500 bg-transparent px-2 py-1"
            />
            m
          </label>
          {scaleProblem && <p role="alert">{scaleProblem}</p>}
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-md bg-brand-900 px-2.5 py-1 font-medium text-white"
            >
              Set scale
            </button>
            <button
              type="button"
              className="underline underline-offset-4"
              onClick={() => onChange({ ...tracing, scaleLine: null })}
            >
              Draw again
            </button>
          </div>
        </form>
      )}
      {scale && (
        <>
          <p>
            <strong>2. Walls.</strong> Click corner after corner. Click the last
            corner again to start a new wall line.
          </p>
          <p className="tabular-nums">
            {walls.length} {walls.length === 1 ? "wall" : "walls"},{" "}
            {formatLength(total)} in all
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={walls.length === 0 && tracing.pending.length === 0}
              className="underline underline-offset-4 disabled:opacity-50"
              onClick={() => onChange(undo(tracing))}
            >
              Undo
            </button>
            <button
              type="button"
              className="underline underline-offset-4"
              onClick={() => onChange({ ...tracing, walls: [], pending: [] })}
            >
              Clear walls
            </button>
            <button
              type="button"
              className="underline underline-offset-4"
              onClick={() => onChange({ ...tracing, scale: null, pending: [] })}
            >
              New scale
            </button>
            {onShow3d && (
              <button
                type="button"
                disabled={walls.length === 0}
                onClick={onShow3d}
                className="rounded-md bg-brand-900 px-2.5 py-1 font-medium text-white disabled:opacity-50"
              >
                Show in 3D
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
