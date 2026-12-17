import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  sortFindings,
  type Finding,
  type FindingStatus,
} from "./findings-api";

/** Address that opens the 3D viewer on one finding. */
export function findingLink(
  origin: string,
  slug: string,
  number: number,
): string {
  return `${origin}/projects/${encodeURIComponent(slug)}/model?finding=${number}`;
}

/** The findings to report, with the chosen statuses, in list order. */
export function reportFindings(
  findings: Finding[],
  statuses: FindingStatus[],
): Finding[] {
  return sortFindings(findings.filter((f) => statuses.includes(f.status)));
}

function cell(value: string | number): string {
  const text = String(value);
  // Quote every cell; double quotes inside are doubled. A leading =, +, - or @
  // would run as a formula in Excel, so it gets a ' in front.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** A CSV file for spreadsheets: one row per finding, with a link to each one in 3D. */
export function findingsCsv(
  findings: Finding[],
  origin: string,
  slug: string,
): string {
  const header = [
    "Number",
    "Title",
    "Status",
    "Priority",
    "Responsible",
    "Due",
    "Objects",
    "Made by",
    "Made on",
    "Comments",
    "Link",
  ];
  const rows = findings.map((f) => [
    f.number,
    f.title,
    STATUS_LABELS[f.status],
    PRIORITY_LABELS[f.priority],
    f.assignee ?? "",
    f.due_date ?? "",
    f.objects
      .map((o) => `${o.system} ${o.ifc_class} ${o.guid}`.replace(/\s+/g, " "))
      .join("; "),
    f.created_by,
    f.created_at.slice(0, 10),
    f.comment_count,
    findingLink(origin, slug, f.number),
  ]);
  // The BOM makes Excel read the file as UTF-8 (æ, ø, å).
  return (
    "﻿" +
    [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n") +
    "\r\n"
  );
}
