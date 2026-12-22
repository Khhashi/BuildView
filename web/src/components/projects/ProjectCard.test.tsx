import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { fact, ProjectCard } from "./ProjectCard";

afterEach(cleanup);

describe("fact", () => {
  it("agrees with its number", () => {
    expect(fact(1, "system", "systems")).toEqual({ value: 1, label: "system" });
    expect(fact(0, "system", "systems").label).toBe("systems");
    expect(fact(2, "system", "systems").label).toBe("systems");
  });
});

describe("ProjectCard", () => {
  it("links the whole card and lists its numbers", () => {
    render(
      <ProjectCard
        href="/projects/house"
        name="House"
        description="Three storeys"
        tag="owner"
        facts={[
          fact(3, "system", "systems"),
          fact(1, "open finding", "open findings"),
        ]}
      />,
    );
    const link = screen.getByRole("link", { name: /^House Three storeys/ });
    expect(link.getAttribute("href")).toBe("/projects/house");
    expect(link.textContent).toContain("Three storeys");
    expect(link.textContent).toContain("owner");
    const terms = screen.getAllByRole("term").map((t) => t.textContent);
    const values = screen.getAllByRole("definition").map((d) => d.textContent);
    expect(terms).toEqual(["systems", "open finding"]);
    expect(values).toEqual(["3", "1"]);
  });
});
