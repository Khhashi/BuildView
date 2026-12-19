import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { HeroModel } from "./HeroModel";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("is hidden from screen readers and survives a failed load", async () => {
  const fetch = vi.fn(async () => new Response("", { status: 404 }));
  vi.stubGlobal("fetch", fetch);
  render(<HeroModel />);
  const panel = screen.getByTestId("hero-model");
  expect(panel.getAttribute("aria-hidden")).toBe("true");
  await vi.waitFor(() =>
    expect(fetch).toHaveBeenCalledWith("/samples/hero-edges.json"),
  );
  expect(panel.childElementCount).toBe(0);
});
