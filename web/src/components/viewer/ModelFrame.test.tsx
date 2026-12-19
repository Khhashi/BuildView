import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ModelFrame } from "./ModelFrame";

afterEach(cleanup);

it("links back, names the page and lists the models", () => {
  render(
    <ModelFrame
      backHref="/projects/demo"
      backLabel="Demo"
      models={["Architecture", "HVAC"]}
    >
      <div>viewer</div>
    </ModelFrame>,
  );
  expect(
    screen.getByRole("link", { name: "← Demo" }).getAttribute("href"),
  ).toBe("/projects/demo");
  expect(screen.getByRole("heading", { name: "3D model" })).toBeTruthy();
  expect(screen.getByText("Architecture, HVAC")).toBeTruthy();
  expect(screen.getByText("viewer")).toBeTruthy();
});
