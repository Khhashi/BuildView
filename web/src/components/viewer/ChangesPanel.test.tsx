import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  changeSummary,
  objectLabel,
  parseChangeReport,
  type ChangeReport,
} from "./change-report";
import { ChangesPanel } from "./ChangesPanel";

afterEach(cleanup);

const report: ChangeReport = {
  system: "Architecture",
  added: [{ guid: "new-wall", ifc_class: "IfcWall", name: "Inner wall" }],
  removed: [{ guid: "old-wall", ifc_class: "IfcWall", name: "Plumbing wall" }],
  changed: [
    {
      old_guid: "kitchen",
      new_guid: "kitchen",
      matched_by: "guid",
      ifc_class: "IfcFurniture",
      name: "Kitchen",
      changes: ["Moved 1 m"],
    },
  ],
  unchanged: 8,
};

describe("change report", () => {
  it("sums up and names objects", () => {
    expect(changeSummary(report)).toBe("1 added, 1 changed, 1 removed");
    expect(objectLabel({ ifc_class: "IfcFurniture", name: null })).toBe(
      "Furniture",
    );
  });

  it("refuses data in another shape", () => {
    expect(parseChangeReport(report)).toBe(report);
    expect(() => parseChangeReport({ system: "A", added: [] })).toThrow(
      /expected format/,
    );
  });
});

describe("ChangesPanel", () => {
  it("lists added, changed and removed objects with what changed", () => {
    render(<ChangesPanel report={report} onShow={vi.fn(async () => true)} />);

    expect(screen.getByRole("heading", { name: "Added (1)" })).toBeDefined();
    expect(
      screen.getByRole("button", { name: /Kitchen.*Moved 1 m/ }),
    ).toBeDefined();
    expect(screen.getByText("Plumbing wall")).toBeDefined();
    expect(screen.queryByRole("button", { name: /Plumbing wall/ })).toBeNull();
    expect(screen.getByText("8 objects unchanged.")).toBeDefined();
  });

  it("shows an added or changed object in 3D", () => {
    const onShow = vi.fn(async () => true);
    render(<ChangesPanel report={report} onShow={onShow} />);

    fireEvent.click(screen.getByRole("button", { name: "Inner wall" }));
    expect(onShow).toHaveBeenLastCalledWith("new-wall", "added");

    fireEvent.click(screen.getByRole("button", { name: /Kitchen/ }));
    expect(onShow).toHaveBeenLastCalledWith("kitchen", "changed");
  });
});

describe("ChangesPanel removed objects", () => {
  it("shows a removed object from the previous version when it is loaded", async () => {
    const onShowRemoved = vi.fn(async () => true);
    render(
      <ChangesPanel
        report={report}
        onShow={vi.fn(async () => true)}
        onShowRemoved={onShowRemoved}
      />,
    );

    const removed = report.removed[0]!;
    fireEvent.click(
      screen.getByRole("button", {
        name: new RegExp(removed.name ?? removed.ifc_class),
      }),
    );

    await vi.waitFor(() =>
      expect(onShowRemoved).toHaveBeenCalledWith(removed.guid),
    );
    expect(screen.getByText(/shown from the previous one/)).toBeTruthy();
  });

  it("only lists removed objects when the previous version is not loaded", () => {
    render(<ChangesPanel report={report} onShow={vi.fn(async () => true)} />);

    expect(screen.getByText("Not in this version")).toBeTruthy();
  });
});

describe("ChangesPanel with slow answers", () => {
  it("reports a missing object only for the newest choice", async () => {
    let finishFirst: (shown: boolean) => void = () => {};
    const onShow = vi
      .fn()
      .mockImplementationOnce(
        () => new Promise<boolean>((resolve) => (finishFirst = resolve)),
      )
      .mockResolvedValue(true);
    render(<ChangesPanel report={report} onShow={onShow} />);

    fireEvent.click(await screen.findByRole("button", { name: /Inner wall/ }));
    fireEvent.click(screen.getByRole("button", { name: /Kitchen/ }));
    await vi.waitFor(() => expect(onShow).toHaveBeenCalledTimes(2));
    finishFirst(false);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.queryByRole("alert")).toBeNull();
  });
});
