import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SelectionBadge } from "./SelectionBadge";

afterEach(cleanup);

describe("SelectionBadge", () => {
  it("names the selected object and clears it", () => {
    const onClear = vi.fn();
    render(
      <SelectionBadge
        selection={{ modelId: "HVAC", localId: 42 }}
        onClear={onClear}
      />,
    );

    expect(
      screen.getByRole("status", { name: "Selected object" }).textContent,
    ).toContain("Object 42 in HVAC");
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onClear).toHaveBeenCalledOnce();
  });
});
