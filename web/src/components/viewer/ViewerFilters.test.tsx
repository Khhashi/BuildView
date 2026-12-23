import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViewerFilters } from "./ViewerFilters";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

function setup(floors: string[], systems = ["Architecture"], keepAs?: string) {
  const viewer = {
    listFloors: vi.fn(async () => floors),
    showFloor: vi.fn(async () => {}),
    listSystems: vi.fn(() => systems),
    setSystemVisible: vi.fn(async () => {}),
    setSection: vi.fn(),
  };
  render(<ViewerFilters viewer={viewer} keepAs={keepAs} />);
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
    const floor = await screen.findByRole("combobox", { name: "Floor" });
    const options = within(floor).getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "All floors",
      "00 Ground",
      "01 First",
    ]);
  });

  it("hides and shows a building system", async () => {
    const viewer = setup([], ["Architecture", "HVAC"]);
    const hvac = await screen.findByRole("checkbox", { name: "HVAC" });
    expect((hvac as HTMLInputElement).checked).toBe(true);

    fireEvent.click(hvac);
    expect(viewer.setSystemVisible).toHaveBeenLastCalledWith("HVAC", false);
    expect((hvac as HTMLInputElement).checked).toBe(false);

    fireEvent.click(hvac);
    expect(viewer.setSystemVisible).toHaveBeenLastCalledWith("HVAC", true);
  });

  it("shows no system choice for a single model", async () => {
    setup(["00 Ground"], ["Architecture"]);
    await screen.findByRole("combobox", { name: "Floor" });
    expect(screen.queryByRole("group", { name: "Systems" })).toBeNull();
  });

  it("offers only the section when there are no floors and only one model", async () => {
    const viewer = setup([]);
    await vi.waitFor(() => expect(viewer.listFloors).toHaveBeenCalled());
    expect(screen.queryByRole("combobox", { name: "Floor" })).toBeNull();
    expect(screen.getByRole("combobox", { name: "Section" })).toBeTruthy();
  });

  it("cuts a section and moves it with the slider", async () => {
    const viewer = setup([]);
    const section = await screen.findByRole("combobox", { name: "Section" });
    expect(screen.queryByRole("slider")).toBeNull();

    fireEvent.change(section, { target: { value: "horizontal" } });
    expect(viewer.setSection).toHaveBeenLastCalledWith("horizontal", 0.5);

    fireEvent.change(screen.getByRole("slider", { name: "Section position" }), {
      target: { value: "20" },
    });
    expect(viewer.setSection).toHaveBeenLastCalledWith("horizontal", 0.2);

    fireEvent.change(section, { target: { value: "off" } });
    expect(viewer.setSection).toHaveBeenLastCalledWith("off", 0.2);
    expect(screen.queryByRole("slider")).toBeNull();
  });

  it("folds away behind a Show button on phones", async () => {
    setup([]);
    const show = await screen.findByRole("button", { name: "Show" });
    const before = show.getAttribute("aria-expanded");
    fireEvent.click(show);
    expect(show.getAttribute("aria-expanded")).not.toBe(before);
    expect(
      document.getElementById(show.getAttribute("aria-controls") ?? ""),
    ).toBeTruthy();
  });

  it("keeps the filters for a project after a reload", async () => {
    let viewer = setup(
      ["00 Ground", "01 First"],
      ["Architecture", "Plumbing"],
      "house",
    );
    fireEvent.change(await screen.findByRole("combobox", { name: "Floor" }), {
      target: { value: "01 First" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Plumbing" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Section" }), {
      target: { value: "front" },
    });
    cleanup();

    viewer = setup(
      ["00 Ground", "01 First"],
      ["Architecture", "Plumbing"],
      "house",
    );
    const floor = await screen.findByRole("combobox", { name: "Floor" });
    expect((floor as HTMLSelectElement).value).toBe("01 First");
    expect(viewer.showFloor).toHaveBeenCalledWith("01 First");
    expect(
      (screen.getByRole("checkbox", { name: "Plumbing" }) as HTMLInputElement)
        .checked,
    ).toBe(false);
    expect(viewer.setSystemVisible).toHaveBeenCalledWith("Plumbing", false);
    expect(viewer.setSection).toHaveBeenCalledWith("front", 0.5);
  });

  it("keeps nothing without a project", async () => {
    setup(["00 Ground"]);
    fireEvent.change(await screen.findByRole("combobox", { name: "Floor" }), {
      target: { value: "00 Ground" },
    });
    expect(sessionStorage.length).toBe(0);
  });

  it("ignores a kept section position out of range", async () => {
    sessionStorage.setItem(
      "buildview:filters:house:section",
      JSON.stringify({ axis: "front", position: 500 }),
    );
    const viewer = setup(["00 Ground"], ["Architecture"], "house");
    await screen.findByRole("combobox", { name: "Floor" });
    expect(viewer.setSection).not.toHaveBeenCalled();
  });
});
