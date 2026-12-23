import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Home from "./page";

afterEach(cleanup);

describe("Home page", () => {
  it("makes opening your own building model the primary action", () => {
    render(<Home />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Bring your building into 3D",
      }),
    ).toBeDefined();

    expect(
      screen
        .getByRole("link", { name: "Open your own model" })
        .getAttribute("href"),
    ).toBe("/viewer");
  });

  it("explains IFC support and tracing floor plans", () => {
    render(<Home />);

    expect(screen.getByText(/IFC files work today/i)).toBeDefined();
    expect(
      screen.getByText(
        /Automatic conversion of PDF and image floor plans is planned/i,
      ),
    ).toBeDefined();
    expect(
      screen.getByText(/Trace its walls in a team project/i),
    ).toBeDefined();
  });

  it("keeps sample projects available as examples", () => {
    render(<Home />);

    expect(
      screen.getByText(/Sample projects are here to demonstrate the tools/i),
    ).toBeDefined();
    expect(
      screen
        .getByRole("link", { name: /Review model clashes/ })
        .getAttribute("href"),
    ).toBe("/projects/sample-building");
    expect(
      screen
        .getByRole("link", { name: /Compare model versions/ })
        .getAttribute("href"),
    ).toBe("/projects/sample-building-v2");
  });
});
