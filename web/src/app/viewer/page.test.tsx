import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ViewerPage from "./page";

vi.mock("@/components/file-picker/LocalFileViewer", () => ({
  LocalFileViewer: () => <div>file picker</div>,
}));

afterEach(cleanup);

describe("Open files page", () => {
  it("says IFC works today and drawings do not yet", () => {
    render(<ViewerPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Open your own building model",
      }),
    ).toBeDefined();
    expect(screen.getByText(/Choose one or more IFC files/i)).toBeDefined();
    expect(
      screen.getByText(/trace its walls to get a simple 3D model/i),
    ).toBeDefined();
    expect(screen.getByText("file picker")).toBeDefined();
  });
});
