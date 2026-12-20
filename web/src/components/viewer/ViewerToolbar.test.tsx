import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViewerToolbar } from "./ViewerToolbar";

afterEach(cleanup);

function setup(image: Blob | null = new Blob(["png"])) {
  const viewer = {
    fitAll: vi.fn(async () => {}),
    setView: vi.fn(async () => {}),
    setProjection: vi.fn(async () => {}),
    snapshot: vi.fn(async () => image),
  };
  render(<ViewerToolbar viewer={viewer} projectName="Sample building" />);
  return viewer;
}

describe("ViewerToolbar", () => {
  it("fits the model with an animation", () => {
    const viewer = setup();
    fireEvent.click(screen.getByRole("button", { name: "Fit model" }));
    expect(viewer.fitAll).toHaveBeenCalledWith(true);
  });

  it("jumps to a fixed view", () => {
    const viewer = setup();
    fireEvent.click(screen.getByRole("button", { name: "Top view" }));
    expect(viewer.setView).toHaveBeenCalledWith("top");
  });

  it("switches between perspective and orthographic", () => {
    const viewer = setup();
    const button = screen.getByRole("button", { name: "Orthographic" });
    expect(button.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(button);
    expect(viewer.setProjection).toHaveBeenLastCalledWith("Orthographic");
    expect(button.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(button);
    expect(viewer.setProjection).toHaveBeenLastCalledWith("Perspective");
  });

  it("saves the view as a PNG named after the project", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 19));
    URL.createObjectURL = vi.fn(() => "blob:view");
    URL.revokeObjectURL = vi.fn();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        expect(this.download).toBe("sample-building-2026-12-19.png");
        expect(this.href).toBe("blob:view");
      });
    const viewer = setup();

    fireEvent.click(screen.getByRole("button", { name: "Save image" }));
    await vi.waitFor(() => expect(click).toHaveBeenCalledOnce());
    expect(viewer.snapshot).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alert")).toBeNull();
    click.mockRestore();
    vi.useRealTimers();
  });

  it("says so when the image cannot be made", async () => {
    setup(null);
    fireEvent.click(screen.getByRole("button", { name: "Save image" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "could not be saved",
    );
  });

  it("shows icons with a tip for each button", () => {
    setup();
    const top = screen.getByRole("button", { name: "Top view" });
    expect(top.querySelector("svg")).toBeTruthy();
    expect(top.textContent).toBe("Top view");

    const ortho = screen.getByRole("button", { name: "Orthographic" });
    expect(ortho.textContent).toBe("Orthographic (off)");
    fireEvent.click(ortho);
    expect(ortho.textContent).toBe("Orthographic (on)");
  });

  it("hides the tips on Escape until focus moves", () => {
    setup();
    const toolbar = screen.getByRole("toolbar", { name: "Camera" });
    const top = screen.getByRole("button", { name: "Top view" });
    fireEvent.keyDown(top, { key: "Escape" });
    expect(toolbar.dataset.tips).toBe("off");
    fireEvent.focus(screen.getByRole("button", { name: "Side view" }));
    expect(toolbar.dataset.tips).toBe("on");
  });
});
