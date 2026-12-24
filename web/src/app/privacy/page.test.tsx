import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PrivacyPage from "./page";

describe("Privacy page", () => {
  it("says what is stored, who gets it and how to remove it", () => {
    render(<PrivacyPage />);
    expect(screen.getByRole("heading", { name: "Privacy" })).toBeDefined();
    expect(screen.getByText(/stay on your computer/)).toBeDefined();
    expect(
      screen.getByRole("heading", { name: "Removing your data" }),
    ).toBeDefined();
  });
});
