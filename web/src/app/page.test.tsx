import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Home from "./page";

afterEach(cleanup);

describe("Home page", () => {
  it("shows the BuildView heading", () => {
    render(<Home />);

    expect(
      screen.getByRole("heading", { level: 1, name: "BuildView" }),
    ).toBeDefined();
  });

  it("says that the app is in early development", () => {
    render(<Home />);

    expect(screen.getByRole("status").textContent).toContain(
      "early development",
    );
  });

  it("lists the four planned features", () => {
    render(<Home />);

    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items).toHaveLength(4);
    expect(items[0]?.textContent).toContain("IFC building models");
  });
});
