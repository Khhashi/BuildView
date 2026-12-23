import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WallPreview } from "./WallPreview";

const build = vi.fn();
const dispose = vi.fn();
vi.mock("./wall-scene", () => ({
  drawWalls: vi.fn(() => ({ build, dispose })),
}));

afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());

const boxes = [{ x: 0, z: 0, length: 10, angle: 0 }];

describe("WallPreview", () => {
  it("builds the walls 2.5 m high and 20 cm thick, and again when changed", async () => {
    render(<WallPreview boxes={boxes} onClose={() => {}} />);
    await vi.waitFor(() => expect(build).toHaveBeenCalledWith(2.5, 0.2));

    fireEvent.change(screen.getByRole("spinbutton", { name: /Height/ }), {
      target: { value: "3" },
    });
    expect(build).toHaveBeenLastCalledWith(3, 0.2);
  });

  it("closes with the button or Escape, and cleans up", async () => {
    const onClose = vi.fn();
    const { unmount } = render(<WallPreview boxes={boxes} onClose={onClose} />);
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Walls in 3D" }), {
      key: "Escape",
    });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(2);
    await vi.waitFor(() => expect(build).toHaveBeenCalled());
    unmount();
    expect(dispose).toHaveBeenCalled();
  });

  it("keeps the last good size while a field is empty or out of range", async () => {
    render(<WallPreview boxes={boxes} onClose={() => {}} />);
    await vi.waitFor(() => expect(build).toHaveBeenCalledWith(2.5, 0.2));
    const height = screen.getByRole("spinbutton", { name: /Height/ });
    fireEvent.change(height, { target: { value: "" } });
    expect((height as HTMLInputElement).value).toBe("");
    fireEvent.change(height, { target: { value: "-1" } });
    expect(screen.getByRole("alert").textContent).toContain("1 to 10 m");
    expect(build).toHaveBeenCalledTimes(1);
  });

  it("moves focus into the dialog and back when it closes", () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const { unmount } = render(
      <WallPreview boxes={boxes} onClose={() => {}} />,
    );
    expect(document.activeElement).toBe(
      screen.getByRole("spinbutton", { name: /Height/ }),
    );
    unmount();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it("lets editors save the walls with the chosen sizes, then links to the model", async () => {
    const onSave = vi.fn(async () => ({
      href: "/projects/house/model",
      label: "Architecture version 1",
    }));
    render(<WallPreview boxes={boxes} onClose={() => {}} onSave={onSave} />);
    fireEvent.change(screen.getByRole("spinbutton", { name: /Thickness/ }), {
      target: { value: "30" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save as model" }));
    await vi.waitFor(() => expect(onSave).toHaveBeenCalledWith(2.5, 0.3));
    const link = await screen.findByRole("link", {
      name: /Saved as Architecture version 1/,
    });
    expect(link.getAttribute("href")).toBe("/projects/house/model");
    // New sizes are not saved yet, so saving is offered again.
    fireEvent.change(screen.getByRole("spinbutton", { name: /Height/ }), {
      target: { value: "3" },
    });
    expect(screen.queryByRole("link", { name: /Saved as/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Save as model" })).toBeTruthy();
  });

  it("offers no saving without permission", () => {
    render(<WallPreview boxes={boxes} onClose={() => {}} />);
    expect(screen.queryByRole("button", { name: "Save as model" })).toBeNull();
  });
});
