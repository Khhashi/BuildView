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
  it("points to the other samples when there is no model", () => {
    render(<ProjectOverview project={demo} />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Demo" }),
    ).toBeDefined();
    expect(screen.queryByRole("link", { name: "Open 3D model" })).toBeNull();
    expect(
      screen
        .getByRole("link", { name: "sample projects" })
        .getAttribute("href"),
    ).toBe("/projects");
  });

  it("shows only the parts the project has, each with a link", () => {
    const models = [
      { name: "Architecture", url: "/a.ifc" },
      { name: "HVAC", url: "/h.ifc" },
      { name: "HVAC (previous)", url: "/h1.ifc", previousOf: "HVAC" },
    ];
    render(
      <ProjectOverview project={{ ...demo, models, clashesUrl: "/c.json" }} />,
    );

    expect(
      screen.getByRole("link", { name: "Open 3D model" }).getAttribute("href"),
    ).toBe("/projects/demo/model");
    expect(
      screen.getByText(/Checked between Architecture, HVAC/),
    ).toBeDefined();
    expect(
      screen.getByRole("link", { name: "Show clashes" }).getAttribute("href"),
    ).toBe("/projects/demo/model");
    expect(screen.queryByText("HVAC (previous)")).toBeNull();
    expect(screen.queryByRole("region", { name: "Changes" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Findings" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Model versions" })).toBeNull();
  });
});
