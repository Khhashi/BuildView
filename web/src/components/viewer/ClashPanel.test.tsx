import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ClashReport } from "./clash-report";
import { ClashPanel } from "./ClashPanel";

afterEach(cleanup);

const report: ClashReport = {
  tolerance_mm: 10,
  systems: [],
  clashes: [
    {
      a: { system: "Architecture", guid: "a1", ifc_class: "IfcSlab" },
      b: { system: "Structure", guid: "b1", ifc_class: "IfcChimney" },
      overlap_mm: 700,
      center_m: [0, 0, 0],
    },
    {
      a: { system: "Architecture", guid: "a2", ifc_class: "IfcSlab" },
      b: { system: "Structure", guid: "b2", ifc_class: "IfcBeam" },
      overlap_mm: 212,
      center_m: [0, 0, 0],
    },
  ],
};

describe("ClashPanel", () => {
  it("lists the clashes with their size", () => {
    render(<ClashPanel report={report} onShow={vi.fn(async () => true)} />);

    const items = within(screen.getByRole("list")).getAllByRole("button");
    expect(items.map((item) => item.textContent)).toEqual([
      "Slab × ChimneyArchitecture / Structure700 mm",
      "Slab × BeamArchitecture / Structure212 mm",
    ]);
    expect(screen.getByRole("button", { name: /Clashes \(2\)/ })).toBeDefined();
  });

  it("shows the chosen clash and marks it", async () => {
    const onShow = vi.fn(async () => true);
    render(<ClashPanel report={report} onShow={onShow} />);

    fireEvent.click(screen.getByRole("button", { name: /Slab × Beam/ }));

    expect(onShow).toHaveBeenCalledWith(report.clashes[1]);
    expect(
      screen
        .getByRole("button", { name: /Slab × Beam/ })
        .getAttribute("aria-current"),
    ).toBe("true");
  });

  it("says so when the objects are not in the models", async () => {
    render(<ClashPanel report={report} onShow={vi.fn(async () => false)} />);

    fireEvent.click(screen.getByRole("button", { name: /Slab × Chimney/ }));

    expect(await screen.findByRole("alert")).toBeDefined();
  });

  it("can be folded away", () => {
    render(<ClashPanel report={report} onShow={vi.fn(async () => true)} />);

    fireEvent.click(screen.getByRole("button", { name: /Clashes/ }));

    expect(screen.queryByRole("list")).toBeNull();
  });
});

describe("ClashPanel findings", () => {
  it("saves the chosen clash as a finding", async () => {
    const onMakeFinding = vi.fn(async () => 7);
    render(
      <ClashPanel
        report={report}
        onShow={vi.fn(async () => true)}
        onMakeFinding={onMakeFinding}
      />,
    );

    expect(screen.queryByRole("button", { name: "Make a finding" })).toBeNull();
    fireEvent.click(screen.getByText("Slab × Beam"));
    fireEvent.click(
      await screen.findByRole("button", { name: "Make a finding" }),
    );

    expect(await screen.findByText("Saved as finding #7.")).toBeTruthy();
    expect(onMakeFinding).toHaveBeenCalledWith(report.clashes[1]);
  });
});

describe("ClashPanel saved clashes", () => {
  it("says when a clash already has a finding", async () => {
    render(
      <ClashPanel
        report={report}
        onShow={vi.fn(async () => true)}
        onMakeFinding={vi.fn(async () => 1)}
        findingFor={(clash) => (clash.a.guid === "a1" ? 3 : undefined)}
      />,
    );

    fireEvent.click(screen.getByText("Slab × Chimney"));
    expect(
      await screen.findByText("Already saved as finding #3."),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Make a finding" })).toBeNull();
  });
});

describe("ClashPanel alignment", () => {
  it("shows warnings about models that do not line up", () => {
    render(
      <ClashPanel
        report={{
          ...report,
          clashes: [],
          warnings: ["HVAC and Structure are 704 m apart."],
        }}
        onShow={vi.fn(async () => true)}
      />,
    );

    expect(screen.getByRole("alert").textContent).toBe(
      "HVAC and Structure are 704 m apart.",
    );
  });
});

describe("ClashPanel exact check", () => {
  it("offers to check the real shapes and says which check was used", () => {
    const onExactChange = vi.fn();
    const { rerender } = render(
      <ClashPanel
        report={report}
        onShow={vi.fn(async () => true)}
        exact={{ on: false, checking: false }}
        onExactChange={onExactChange}
      />,
    );

    fireEvent.click(screen.getByLabelText("Check the real shapes (slower)"));
    expect(onExactChange).toHaveBeenCalledWith(true);

    rerender(
      <ClashPanel
        report={{ ...report, method: "exact" }}
        onShow={vi.fn(async () => true)}
        exact={{ on: true, checking: false }}
        onExactChange={onExactChange}
      />,
    );
    expect(
      screen.getByText(/Real shapes cross or lie inside each other/),
    ).toBeTruthy();
  });
});
