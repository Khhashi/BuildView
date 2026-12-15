import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LoadStatus } from "./LoadStatus";

afterEach(cleanup);

describe("LoadStatus", () => {
  it("shows which model is loading and how far it has come", () => {
    render(
      <LoadStatus
        status={{
          state: "loading",
          progress: {
            model: "HVAC",
            index: 3,
            count: 3,
            stage: "converting",
            fraction: 1,
          },
        }}
        onRetry={() => {}}
      />,
    );

    expect(screen.getByRole("status").textContent).toContain(
      "Converting HVAC (3 of 3)",
    );
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(
      "100",
    );
  });

  it("shows the error and lets the user try again", () => {
    const onRetry = vi.fn();
    render(
      <LoadStatus
        status={{ state: "error", message: "File not found." }}
        onRetry={onRetry}
      />,
    );

    expect(screen.getByRole("alert").textContent).toContain("File not found.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("shows nothing when the model is ready", () => {
    const { container } = render(
      <LoadStatus status={{ state: "ready" }} onRetry={() => {}} />,
    );
    expect(container.childElementCount).toBe(0);
  });
});
