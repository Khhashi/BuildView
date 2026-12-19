import { describe, expect, it } from "vitest";
import { flatDrawing, sceneRadius } from "./hero-scene";

describe("sceneRadius", () => {
  it("reaches the point furthest from the centre, in metres", () => {
    expect(
      sceneRadius({ A: [0, 0, 0, 300, 400, 0], B: [0, -100, 0, 0, 0, 0] }),
    ).toBe(5);
  });

  it("is zero without lines", () => {
    expect(sceneRadius({})).toBe(0);
  });
});

describe("flatDrawing", () => {
  it("draws every segment of every system as an SVG path", () => {
    const { lines, viewBox } = flatDrawing({
      A: [0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 100, 0],
      B: [0, 0, 0, 0, 0, 100],
    });
    expect(lines.A?.match(/M/g)).toHaveLength(2);
    expect(lines.B?.match(/M/g)).toHaveLength(1);
    expect(viewBox.split(" ")).toHaveLength(4);
  });
});
