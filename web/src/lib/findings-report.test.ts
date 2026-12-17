import { describe, expect, it } from "vitest";
import type { Finding } from "./findings-api";
import { findingLink, findingsCsv, reportFindings } from "./findings-report";

const f = (number: number, changes: Partial<Finding> = {}): Finding => ({
  number,
  title: `Finding ${number}`,
  description: "",
  priority: "medium",
  status: "open",
  created_by: "kari@example.com",
  created_at: "2026-12-16T10:00:00Z",
  objects: [
    {
      system: "HVAC",
      guid: "0DUCT00000000000000000",
      ifc_class: "IfcDuctSegment",
    },
  ],
  comment_count: 2,
  ...changes,
});

describe("findings report", () => {
  it("links to the finding in the 3D viewer", () => {
    expect(findingLink("https://app.example", "main street", 3)).toBe(
      "https://app.example/projects/main%20street/model?finding=3",
    );
  });

  it("keeps the chosen statuses", () => {
    const list = [
      f(1, { status: "closed" }),
      f(2),
      f(3, { status: "in_progress" }),
    ];
    expect(
      reportFindings(list, ["open", "in_progress"]).map((x) => x.number),
    ).toEqual([3, 2]);
  });

  it("writes a CSV that spreadsheets read safely", () => {
    const csv = findingsCsv(
      [
        f(1, { title: 'Duct "A" × beam, level 2' }),
        f(2, { title: "=HYPERLINK(evil)" }),
      ],
      "https://app.example",
      "house",
    );
    const lines = csv.slice(1).trimEnd().split("\r\n");

    expect(csv.startsWith("﻿")).toBe(true);
    expect(lines[0]).toBe(
      '"Number","Title","Status","Priority","Responsible","Due","Objects","Made by","Made on","Comments","Link"',
    );
    expect(lines[1]).toBe(
      '"1","Duct ""A"" × beam, level 2","Open","Medium","","","HVAC IfcDuctSegment 0DUCT00000000000000000","kari@example.com","2026-12-16","2","https://app.example/projects/house/model?finding=1"',
    );
    expect(lines[2]).toContain(`"'=HYPERLINK(evil)"`);
  });
});
