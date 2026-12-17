import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Home from "./page";

afterEach(cleanup);

describe("Home page", () => {
  it("shows what you can do with BuildView", () => {
    render(<Home />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Review building models in 3D",
      }),
    ).toBeDefined();
  });

  it("links to the viewer and project list", () => {
    render(<Home />);

    expect(
      screen.getByRole("link", { name: "Open IFC files" }).getAttribute("href"),
    ).toBe("/viewer");
    expect(
      screen
        .getByRole("link", { name: "Browse projects" })
        .getAttribute("href"),
    ).toBe("/projects");
  });

  it("links directly to the sample projects", () => {
    render(<Home />);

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
