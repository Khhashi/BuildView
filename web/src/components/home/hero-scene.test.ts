import { describe, expect, it } from "vitest";
import { sceneRadius } from "./hero-scene";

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
