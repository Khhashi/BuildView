export type Project = {
  id: string;
  name: string;
  description: string;
};

/**
 * Projects are kept in code until the database is added (#53, #54).
 * The demo uses the Duplex sample model (see docs/IMAGE-SOURCES.md).
 */
const projects: Project[] = [
  {
    id: "duplex-demo",
    name: "Duplex demo",
    description:
      "A two-family house with architecture, structure and building services. Used to try out BuildView.",
  },
];

export function listProjects(): Project[] {
  return projects;
}

export function getProject(id: string): Project | undefined {
  return projects.find((project) => project.id === id);
}
