import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { listProjects } from "@/lib/projects";
import { ProjectList } from "./ProjectList";

describe("ProjectList", () => {
  it("counts every model version of a sample, earlier ones included", () => {
    const project = listProjects()[0]!;
    render(<ProjectList projects={[project]} />);
    const card = screen.getByRole("link", { name: new RegExp(project.name) });
    const n = project.models.length;
    // The label comes before its number in the page text.
    expect(card.textContent).toContain(
      `${n === 1 ? "version" : "versions"}${n}`,
    );
  });
});
