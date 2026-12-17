import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { getProject, listProjects } from "@/lib/projects";
import { ProjectList } from "./ProjectList";
import { ProjectOverview } from "./ProjectOverview";

afterEach(cleanup);

const demo = {
  id: "demo",
  name: "Demo",
  description: "A test project.",
  models: [],
};

describe("projects data", () => {
  it("finds a project by id", () => {
    const first = listProjects()[0];
    expect(first).toBeDefined();
    expect(getProject(first!.id)).toEqual(first);
  });

  it("returns nothing for an unknown id", () => {
    expect(getProject("does-not-exist")).toBeUndefined();
  });
});

describe("ProjectList", () => {
  it("links each project to its page", () => {
    render(<ProjectList projects={[demo]} />);

    const link = screen.getByRole("link", { name: /Demo/ });
    expect(link.getAttribute("href")).toBe("/projects/demo");
  });

  it("shows a message when there are no projects", () => {
    render(<ProjectList projects={[]} />);

    expect(screen.getByText(/No projects yet/)).toBeDefined();
    expect(screen.queryByRole("list")).toBeNull();
  });
});

describe("ProjectOverview", () => {
  it("shows the project name and an empty screen for each section", () => {
    render(<ProjectOverview project={demo} />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Demo" }),
    ).toBeDefined();
    for (const name of ["3D model", "Clashes", "Model versions", "Findings"]) {
      expect(screen.getByRole("region", { name })).toBeDefined();
    }
    expect(screen.queryByRole("link", { name: "Open 3D model" })).toBeNull();
  });

  it("links to the 3D viewer when the project has models", () => {
    const models = [{ name: "Architecture", url: "/a.ifc" }];
    render(<ProjectOverview project={{ ...demo, models }} />);

    const link = screen.getByRole("link", { name: "Open 3D model" });
    expect(link.getAttribute("href")).toBe("/projects/demo/model");
  });
});
