import { categoryLabel } from "./object-details";

/** An object in a comparison, as the API's POST /models/compare returns it. */
export type ComparedObject = {
  guid: string;
  ifc_class: string;
  name: string | null;
};

export type ChangedObject = {
  old_guid: string;
  new_guid: string;
  matched_by: "guid" | "shape";
  ifc_class: string;
  name: string | null;
  changes: string[];
};

export type ChangeReport = {
  /** The model that was compared, e.g. "Architecture". */
  system: string;
  added: ComparedObject[];
  removed: ComparedObject[];
  changed: ChangedObject[];
  unchanged: number;
};

/** Checks the shape of a downloaded comparison, so a broken file fails clearly. */
export function parseChangeReport(data: unknown): ChangeReport {
  const report = data as Partial<ChangeReport> | null;
  const lists = [report?.added, report?.removed, report?.changed];
  if (
    !report ||
    typeof report.system !== "string" ||
    !lists.every(Array.isArray)
  ) {
    throw new Error("The model comparison is not in the expected format.");
  }
  return report as ChangeReport;
}

/** "kitchen", or "Furniture" when the object has no name. */
export function objectLabel(item: {
  ifc_class: string;
  name: string | null;
}): string {
  return item.name?.trim() || categoryLabel(item.ifc_class);
}

/** "1 added, 2 changed, 1 removed". */
export function changeSummary(report: ChangeReport): string {
  return `${report.added.length} added, ${report.changed.length} changed, ${report.removed.length} removed`;
}
