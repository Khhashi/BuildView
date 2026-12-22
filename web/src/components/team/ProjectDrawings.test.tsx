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

  it("opens the tab during the click and sends it to the link", async () => {
    const tab = { opener: {}, location: { href: "" }, close: vi.fn() };
    const open = vi
      .spyOn(window, "open")
      .mockReturnValue(tab as unknown as Window);
    const api = fakeApi();
    render(<ProjectDrawings slug="house" canUpload={false} api={api} />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Ground floor plan" }),
    );

    expect(open).toHaveBeenCalledWith("", "_blank");
    expect(tab.opener).toBeNull();
    await vi.waitFor(() =>
      expect(tab.location.href).toBe("https://files/plan"),
    );
    open.mockRestore();
  });

  it("names a drawing after a long file name without going over 200 characters", async () => {
    const api = fakeApi([]);
    render(<ProjectDrawings slug="house" canUpload api={api} />);
    const file = new File(["%PDF-"], `${"a".repeat(250)}.pdf`);
    fireEvent.change(await screen.findByLabelText("Drawing file"), {
      target: { files: [file] },
    });
    fireEvent.submit(
      screen.getByRole("button", { name: "Add drawing" }).closest("form")!,
    );
    await vi.waitFor(() => expect(api.addDrawing).toHaveBeenCalled());
    const [, name, sent] = api.addDrawing.mock.calls[0] as unknown as [
      string,
      string,
      File,
    ];
    expect(name).toHaveLength(200);
    expect(sent).toBe(file);
  });

  it("keeps the newest list when an older request answers last", async () => {
    let answerFirst: (list: Drawing[]) => void = () => {};
    const api = fakeApi();
    api.drawings
      .mockImplementationOnce(
        () => new Promise((resolve) => (answerFirst = resolve)),
      )
      .mockResolvedValue([plan]);
    render(<ProjectDrawings slug="house" canUpload api={api} />);
    fireEvent.change(screen.getByLabelText("Drawing file"), {
      target: { files: [new File(["%PDF-"], "plan.pdf")] },
    });
    fireEvent.submit(
      screen.getByRole("button", { name: "Add drawing" }).closest("form")!,
    );
    expect(
      await screen.findByRole("button", { name: "Ground floor plan" }),
    ).toBeTruthy();

    answerFirst([]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(
      screen.getByRole("button", { name: "Ground floor plan" }),
    ).toBeTruthy();
  });
});
