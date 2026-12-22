import { describe, expect, it } from "vitest";
import { anchoredScroll, clampZoom, stepZoom } from "./zoom";

describe("zoom", () => {
  it("steps by a quarter and stays within limits", () => {
    expect(stepZoom(1, 1)).toBe(1.25);
    expect(stepZoom(1.25, -1)).toBe(1);
    expect(stepZoom(8, 1)).toBe(8);
    expect(clampZoom(0.01)).toBe(0.25);
  });

  it("keeps the point under the pointer still", () => {
    // At x = 100 in the view, scrolled 50 in: content point 150 → 300 at 2×.
    expect(
      anchoredScroll({ left: 50, top: 0 }, { x: 100, y: 0 }, 1, 2),
    ).toEqual({
      left: 200,
      top: 0,
    });
  });
});
