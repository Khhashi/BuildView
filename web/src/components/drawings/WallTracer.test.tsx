import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  emptyTracing,
  traceClick,
  TracePanel,
  type Tracing,
  undo,
} from "./WallTracer";

afterEach(cleanup);

const scaled: Tracing = { ...emptyTracing, scale: { metresPerUnit: 20 } };

describe("traceClick", () => {
  it("takes two clicks for the scale line, then waits for its length", () => {
    let state = traceClick(emptyTracing, { x: 0.1, y: 0.5 });
    expect(state.pending).toHaveLength(1);
    state = traceClick(state, { x: 0.6, y: 0.5 });
    expect(state.scaleLine).toEqual([
      { x: 0.1, y: 0.5 },
      { x: 0.6, y: 0.5 },
    ]);
    expect(traceClick(state, { x: 0.9, y: 0.9 })).toBe(state);
  });

  it("draws walls corner to corner and stops on the last corner", () => {
    let state = traceClick(scaled, { x: 0.1, y: 0.1 });
    state = traceClick(state, { x: 0.5, y: 0.101 });
    state = traceClick(state, { x: 0.5, y: 0.4 });
    expect(state.walls).toEqual([
      { a: { x: 0.1, y: 0.1 }, b: { x: 0.5, y: 0.1 } },
      { a: { x: 0.5, y: 0.1 }, b: { x: 0.5, y: 0.4 } },
    ]);
    state = traceClick(state, { x: 0.5, y: 0.4 });
    expect(state.pending).toEqual([]);
  });
});

describe("traceClick and undo", () => {
  it("snaps to a clicked corner before straightening", () => {
    const state: Tracing = {
      ...scaled,
      walls: [{ a: { x: 0.8, y: 0.2 }, b: { x: 0.8, y: 0.54 } }],
      pending: [{ x: 0.1, y: 0.5 }],
    };
    expect(traceClick(state, { x: 0.8, y: 0.54 }).walls.at(-1)?.b).toEqual({
      x: 0.8,
      y: 0.54,
    });
  });

  it("undoes a new line's first corner, then goes back along a wall", () => {
    const a = { x: 0, y: 0 };
    const b = { x: 0.5, y: 0 };
    const c = { x: 0.5, y: 0.5 };
    const d = { x: 0.9, y: 0.9 };
    const state: Tracing = {
      ...scaled,
      walls: [
        { a, b },
        { a: b, b: c },
      ],
      pending: [d],
    };
    const once = undo(state);
    expect(once.walls).toHaveLength(2);
    expect(once.pending).toEqual([]);
    const twice = undo(once);
    expect(twice.walls).toEqual([{ a, b }]);
    expect(twice.pending).toEqual([b]);
  });
});

describe("TracePanel", () => {
  it("says why a scale is not set", () => {
    const waiting: Tracing = {
      ...emptyTracing,
      scaleLine: [
        { x: 0.1, y: 0.5 },
        { x: 0.6, y: 0.5 },
      ],
    };
    render(<TracePanel tracing={waiting} onChange={vi.fn()} />);
    fireEvent.change(screen.getByRole("textbox", { name: /Real length/ }), {
      target: { value: "0" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Set scale" }));
    expect(screen.getByRole("alert").textContent).toContain("above 0");
  });

  it("sets the scale from the length typed, with a comma or a point", () => {
    const onChange = vi.fn();
    const waiting: Tracing = {
      ...emptyTracing,
      scaleLine: [
        { x: 0.1, y: 0.5 },
        { x: 0.6, y: 0.5 },
      ],
    };
    render(<TracePanel tracing={waiting} onChange={onChange} />);
    fireEvent.change(screen.getByRole("textbox", { name: /Real length/ }), {
      target: { value: "10,5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Set scale" }));
    expect(onChange.mock.calls[0]?.[0].scale.metresPerUnit).toBeCloseTo(21);
  });

  it("totals the walls and undoes the last one", () => {
    const onChange = vi.fn();
    const two: Tracing = {
      ...scaled,
      walls: [
        { a: { x: 0, y: 0 }, b: { x: 0.5, y: 0 } },
        { a: { x: 0.5, y: 0 }, b: { x: 0.5, y: 0.25 } },
      ],
      pending: [{ x: 0.5, y: 0.25 }],
    };
    render(<TracePanel tracing={two} onChange={onChange} />);
    expect(screen.getByText("2 walls, 15.00 m in all")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onChange.mock.calls[0]?.[0].walls).toHaveLength(1);
    expect(onChange.mock.calls[0]?.[0].pending).toEqual([{ x: 0.5, y: 0 }]);
  });
});
