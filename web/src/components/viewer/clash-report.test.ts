import { describe, expect, it } from "vitest";
import {
  clashSystems,
  clashTitle,
  formatOverlap,
  parseClashReport,
  type Clash,
} from "./clash-report";

const clash: Clash = {
  a: { system: "Architecture", guid: "a1", ifc_class: "IfcSlab" },
  b: { system: "Structure", guid: "b1", ifc_class: "IfcChimney" },
  overlap_mm: 700,
  center_m: [8, 8, 3],
};

describe("clash texts", () => {
  it("names the two kinds of objects and their systems", () => {
    expect(clashTitle(clash)).toBe("Slab × Chimney");
    expect(clashSystems(clash)).toBe("Architecture / Structure");
  });

  it("shows overlaps in mm, and in m from one metre", () => {
    expect(formatOverlap(44.6)).toBe("45 mm");
    expect(formatOverlap(700)).toBe("700 mm");
    expect(formatOverlap(1250)).toBe("1.25 m");
  });
});

describe("parseClashReport", () => {
  it("accepts a report from the API", () => {
    const report = { tolerance_mm: 10, systems: [], clashes: [clash] };
    expect(parseClashReport(report)).toBe(report);
  });

  it("refuses data in another shape", () => {
    expect(() => parseClashReport(null)).toThrow(/expected format/);
    expect(() =>
      parseClashReport({ tolerance_mm: 10, clashes: [{ a: {} }] }),
    ).toThrow();
  });
});
