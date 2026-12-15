import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViewerToolbar } from "./ViewerToolbar";

afterEach(cleanup);

function setup() {
  const viewer = {
    fitAll: vi.fn(async () => {}),
    setView: vi.fn(async () => {}),
    setProjection: vi.fn(async () => {}),
  };
  render(<ViewerToolbar viewer={viewer} />);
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
});
