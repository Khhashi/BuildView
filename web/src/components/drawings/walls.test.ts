import { describe, expect, it } from "vitest";
import {
  formatLength,
  lengthInMetres,
  scaleFrom,
  wallBoxes,
  wallsInMetres,
  snap,
  straighten,
  toPage,
} from "./walls";

describe("walls", () => {
  it("measures in page units that are true both ways", () => {
    // A page twice as wide as tall: halfway down is 0.25 units.
    expect(toPage(0.5, 0.5, 0.5)).toEqual({ x: 0.5, y: 0.25 });
  });

  it("sets the scale from a known length and measures walls with it", () => {
    const scale = scaleFrom({ x: 0.1, y: 0.2 }, { x: 0.6, y: 0.2 }, 10);
    expect(scale?.metresPerUnit).toBeCloseTo(20);
    const wall = { a: { x: 0, y: 0 }, b: { x: 0, y: 0.15 } };
    expect(lengthInMetres(wall, scale!)).toBeCloseTo(3);
    expect(scaleFrom({ x: 0, y: 0 }, { x: 0.5, y: 0 }, 0)).toBeNull();
    expect(scaleFrom({ x: 0, y: 0 }, { x: 0.001, y: 0 }, 5)).toBeNull();
    expect(scaleFrom({ x: 0, y: 0 }, { x: 0.5, y: 0 }, Infinity)).toBeNull();
    expect(scaleFrom({ x: NaN, y: 0 }, { x: 0.5, y: 0 }, 5)).toBeNull();
    expect(scaleFrom({ x: 0, y: 0 }, { x: Infinity, y: 0 }, 5)).toBeNull();
  });

  it("writes lengths in metres, or centimetres below a metre", () => {
    expect(formatLength(3.456)).toBe("3.46 m");
    expect(formatLength(0.854)).toBe("85 cm");
  });

  it("snaps to a nearby wall end, so corners meet", () => {
    const walls = [{ a: { x: 0.2, y: 0.2 }, b: { x: 0.5, y: 0.2 } }];
    expect(snap({ x: 0.505, y: 0.203 }, walls)).toEqual({ x: 0.5, y: 0.2 });
    expect(snap({ x: 0.6, y: 0.3 }, walls)).toEqual({ x: 0.6, y: 0.3 });
  });

  it("keeps nearly straight walls straight", () => {
    const from = { x: 0.2, y: 0.2 };
    expect(straighten(from, { x: 0.6, y: 0.21 })).toEqual({ x: 0.6, y: 0.2 });
    expect(straighten(from, { x: 0.205, y: 0.5 })).toEqual({ x: 0.2, y: 0.5 });
    expect(straighten(from, { x: 0.5, y: 0.5 })).toEqual({ x: 0.5, y: 0.5 });
  });

  it("turns walls into boxes in metres around the middle of the plan", () => {
    const boxes = wallBoxes(
      [
        { a: { x: 0, y: 0 }, b: { x: 0.5, y: 0 } },
        { a: { x: 0.5, y: 0 }, b: { x: 0.5, y: 0.25 } },
      ],
      { metresPerUnit: 20 },
    );
    expect(boxes[0]).toEqual({ x: 0, z: -2.5, length: 10, angle: 0 });
    expect(boxes[1]?.x).toBeCloseTo(5);
    expect(boxes[1]?.z).toBeCloseTo(0);
    expect(boxes[1]?.length).toBeCloseTo(5);
    expect(boxes[1]?.angle).toBeCloseTo(Math.PI / 2);
    expect(wallBoxes([], { metresPerUnit: 1 })).toEqual([]);
  });

  it("gives walls in metres from the top-left of the page for saving", () => {
    expect(
      wallsInMetres([{ a: { x: 0.1, y: 0.2 }, b: { x: 0.5, y: 0.2 } }], {
        metresPerUnit: 20,
      }),
    ).toEqual([{ ax: 2, ay: 4, bx: 10, by: 4 }]);
  });
});
