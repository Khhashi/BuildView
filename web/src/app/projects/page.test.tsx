import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProjectsPage from "./page";

vi.mock("@/lib/auth", () => ({ signInProviders: () => [] }));

afterEach(cleanup);

describe("Projects page", () => {
  it("leads with your own model and is honest about drawings", () => {
    render(<ProjectsPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Start with your own building",
      }),
    ).toBeDefined();
    expect(
      screen
        .getByRole("link", { name: "Open your IFC files" })
        .getAttribute("href"),
    ).toBe("/viewer");
    expect(
      screen.getByText(/open IFC model files from your computer now/i),
    ).toBeDefined();
    expect(
      screen.getByText(/trace its walls to get a simple 3D model/i),
    ).toBeDefined();
    expect(
      screen.getByText(/Team projects need sign-in, which is not set up/i),
    ).toBeDefined();
  });

  it("lists the sample projects as examples", () => {
    render(<ProjectsPage />);

    expect(
      screen.getByText(/The sample houses below are only examples/i),
    ).toBeDefined();
    expect(
      screen.getByRole("link", { name: /^Sample building A small/ }),
    ).toBeDefined();
  });
});
