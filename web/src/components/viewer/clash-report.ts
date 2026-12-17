import { categoryLabel } from "./object-details";

/** One object in a clash, as the API's POST /clashes/boxes returns it. */
export type ClashObject = { system: string; guid: string; ifc_class: string };

export type Clash = {
  a: ClashObject;
  b: ClashObject;
  overlap_mm: number;
  center_m: [number, number, number];
};

export type ClashReport = {
  tolerance_mm: number;
  /** "boxes" for the quick check, "exact" when the real shapes were checked. */
  method?: "boxes" | "exact";
  systems: { name: string; objects: number }[];
  clashes: Clash[];
  /** Systems that do not seem to share coordinates or units, in plain words. */
  warnings?: string[];
};

/** Checks the shape of a downloaded report, so a broken file fails clearly. */
export function parseClashReport(data: unknown): ClashReport {
  const report = data as Partial<ClashReport> | null;
  if (
    !report ||
    typeof report.tolerance_mm !== "number" ||
    !Array.isArray(report.clashes) ||
    !report.clashes.every(
      (clash) =>
        clash?.a?.guid &&
        clash?.b?.guid &&
        typeof clash.overlap_mm === "number",
    )
  ) {
    throw new Error("The clash results are not in the expected format.");
  }
  return report as ClashReport;
}

/** "Slab × Chimney". */
export function clashTitle(clash: Clash): string {
  return `${categoryLabel(clash.a.ifc_class)} × ${categoryLabel(clash.b.ifc_class)}`;
}

/** "Architecture / Structure". */
export function clashSystems(clash: Clash): string {
  return `${clash.a.system} / ${clash.b.system}`;
}

/** "45 mm", "700 mm", "1.25 m". */
export function formatOverlap(mm: number): string {
  if (mm >= 1000) return `${Number((mm / 1000).toFixed(2))} m`;
  return `${Math.round(mm)} mm`;
}
