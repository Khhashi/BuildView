import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, type Drawing, type FindingsApi } from "@/lib/findings-api";
import { ProjectDrawings } from "./ProjectDrawings";

afterEach(cleanup);

const plan: Drawing = {
  id: "d1",
  name: "Ground floor plan",
  file_name: "plan.pdf",
  content_type: "application/pdf",
  size_bytes: 2048,
  uploaded_by: "kari@example.com",
  uploaded_at: "2026-12-22T03:00:00Z",
};

function fakeApi(list: Drawing[] = [plan]) {
  const api = {
    drawings: vi.fn(async () => list),
    addDrawing: vi.fn(async () => plan),
    drawingLink: vi.fn(async () => ({
      url: "https://files/plan",
      expires_in_s: 300,
    })),
  };
  return api as unknown as FindingsApi & typeof api;
}

describe("ProjectDrawings", () => {
  it("lists the drawings with their type and size", async () => {
    render(<ProjectDrawings slug="house" canUpload={false} api={fakeApi()} />);
    expect(
      await screen.findByRole("button", { name: "Ground floor plan" }),
    ).toBeTruthy();
    expect(screen.getByText(/PDF, 2/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add drawing" })).toBeNull();
  });

  it("lets editors add a drawing, named after the file if no name is given", async () => {
    const api = fakeApi([]);
    render(<ProjectDrawings slug="house" canUpload api={api} />);
    expect(await screen.findByText(/No drawings yet/)).toBeTruthy();

    const file = new File(["%PDF-"], "level-1.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(screen.getByLabelText("Drawing file"), {
      target: { files: [file] },
    });
    // jsdom cannot fill a file input, so submit the form directly.
    fireEvent.submit(
      screen.getByRole("button", { name: "Add drawing" }).closest("form")!,
    );

    await vi.waitFor(() =>
      expect(api.addDrawing).toHaveBeenCalledWith("house", "level-1.pdf", file),
    );
    await vi.waitFor(() => expect(api.drawings).toHaveBeenCalledTimes(2));
  });

  it("says what went wrong", async () => {
    const api = fakeApi([]);
    api.addDrawing.mockRejectedValueOnce(
      new ApiError("invalid", "Drawings must be PDF, PNG or JPEG files."),
    );
    render(<ProjectDrawings slug="house" canUpload api={api} />);
    fireEvent.change(await screen.findByLabelText("Drawing file"), {
      target: { files: [new File(["x"], "plan.svg")] },
    });
    // jsdom cannot fill a file input, so submit the form directly.
    fireEvent.submit(
      screen.getByRole("button", { name: "Add drawing" }).closest("form")!,
    );
    expect((await screen.findByRole("alert")).textContent).toContain(
      "PDF, PNG or JPEG",
    );
  });
});
