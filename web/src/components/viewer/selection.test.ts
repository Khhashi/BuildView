import { describe, expect, it } from "vitest";
import { isClick, sameSelection, toModelIdMap } from "./selection";

describe("isClick", () => {
  it("counts a small wobble as a click", () => {
    expect(isClick({ x: 100, y: 100 }, { x: 103, y: 104 })).toBe(true);
  });

  it("treats a drag as camera movement", () => {
    expect(isClick({ x: 100, y: 100 }, { x: 140, y: 100 })).toBe(false);
  });
});

describe("toModelIdMap", () => {
  it("puts the object under its model", () => {
    expect(toModelIdMap({ modelId: "HVAC", localId: 7 })).toEqual({
      HVAC: new Set([7]),
    });
  });
});

describe("sameSelection", () => {
  it("compares model and object", () => {
    const a = { modelId: "HVAC", localId: 7 };
    expect(sameSelection(a, { ...a })).toBe(true);
    expect(sameSelection(a, { ...a, localId: 8 })).toBe(false);
    expect(sameSelection(a, null)).toBe(false);
    expect(sameSelection(null, null)).toBe(true);
  });
});
