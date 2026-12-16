import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViewerFilters } from "./ViewerFilters";

afterEach(cleanup);

function setup(floors: string[]) {
  const viewer = {
    listFloors: vi.fn(async () => floors),
    showFloor: vi.fn(async () => {}),
  };
  render(<ViewerFilters viewer={viewer} />);
  return viewer;
}

describe("ViewerFilters", () => {
  it("shows one floor, then all floors again", async () => {
    const viewer = setup(["00 Ground", "01 First"]);
    const select = await screen.findByRole("combobox", { name: "Floor" });

    fireEvent.change(select, { target: { value: "01 First" } });
    expect(viewer.showFloor).toHaveBeenLastCalledWith("01 First");

    fireEvent.change(select, { target: { value: "" } });
    expect(viewer.showFloor).toHaveBeenLastCalledWith(null);
  });

  it("lists all floors after the All floors option", async () => {
    setup(["00 Ground", "01 First"]);
    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "All floors",
      "00 Ground",
      "01 First",
    ]);
  });

  it("stays hidden when the models have no floors", async () => {
    const viewer = setup([]);
    await vi.waitFor(() => expect(viewer.listFloors).toHaveBeenCalled());
    expect(screen.queryByRole("combobox")).toBeNull();
  });
});
