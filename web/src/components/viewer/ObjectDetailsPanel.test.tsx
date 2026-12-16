import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ObjectDetailsPanel } from "./ObjectDetailsPanel";

afterEach(cleanup);

const selection = { modelId: "Architecture", localId: 261 };

describe("ObjectDetailsPanel", () => {
  it("shows the object's name, attributes and property sets", async () => {
    const viewer = {
      getItemData: vi.fn(async () => ({
        _category: { value: "IFCSLAB" },
        Name: { value: "Roof slab" },
        IsDefinedBy: [
          {
            _category: { value: "IFCPROPERTYSET" },
            Name: { value: "Pset_SlabCommon" },
            HasProperties: [
              { Name: { value: "IsExternal" }, NominalValue: { value: true } },
            ],
          },
        ],
      })),
    };
    render(
      <ObjectDetailsPanel
        selection={selection}
        viewer={viewer}
        onClose={() => {}}
      />,
    );

    expect(
      await screen.findByRole("heading", { name: "Roof slab" }),
    ).toBeDefined();
    expect(screen.getByText("Slab · Architecture")).toBeDefined();
    expect(screen.getByText("IfcSlab")).toBeDefined();
    expect(screen.getByText("Pset_SlabCommon")).toBeDefined();
    expect(screen.getByText("IsExternal").nextSibling?.textContent).toBe("Yes");
    expect(viewer.getItemData).toHaveBeenCalledWith(selection);
  });

  it("says so when the details cannot be read, and can be closed", async () => {
    const onClose = vi.fn();
    const viewer = { getItemData: vi.fn(async () => null) };
    render(
      <ObjectDetailsPanel
        selection={selection}
        viewer={viewer}
        onClose={onClose}
      />,
    );

    expect(await screen.findByText(/could not be read/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
