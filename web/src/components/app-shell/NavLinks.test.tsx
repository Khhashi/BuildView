import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NavLinks, NavLinksFallback } from "./NavLinks";

const pathname = vi.hoisted(() => ({ current: "/" }));

vi.mock("next/navigation", () => ({
  usePathname: () => pathname.current,
}));

afterEach(cleanup);

describe("NavLinks", () => {
  it("marks the current section", () => {
    pathname.current = "/projects/demo";
    render(<NavLinks />);

    const current = screen.getByRole("link", { current: "page" });
    expect(current.textContent).toBe("Projects");
    expect(
      screen
        .getByRole("link", { name: "Open files" })
        .getAttribute("aria-current"),
    ).toBeNull();
  });

  it("marks no link before the URL is known", () => {
    render(<NavLinksFallback />);

    expect(screen.getAllByRole("link")).toHaveLength(2);
    expect(screen.queryByRole("link", { current: "page" })).toBeNull();
  });
});
