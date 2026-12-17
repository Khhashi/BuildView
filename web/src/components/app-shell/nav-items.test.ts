import { describe, expect, it } from "vitest";
import { isActive } from "./nav-items";

describe("isActive", () => {
  it("marks Overview only on the start page", () => {
    expect(isActive("/", "/")).toBe(true);
    expect(isActive("/", "/projects")).toBe(false);
  });

  it("marks a section on its own page and on pages below it", () => {
    expect(isActive("/projects", "/projects")).toBe(true);
    expect(isActive("/projects", "/projects/demo")).toBe(true);
  });

  it("does not match pages that only start with the same letters", () => {
    expect(isActive("/projects", "/projects-archive")).toBe(false);
  });
});
