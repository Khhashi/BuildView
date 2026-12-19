import type { ModelSource } from "@/components/viewer/engine";

export type Project = {
  id: string;
  name: string;
  description: string;
  /** IFC models shown together in the 3D viewer. */
  models: ModelSource[];
  /** Clash results from the API's POST /clashes/boxes, prepared ahead of time. */
  clashesUrl?: string;
  /** Comparison with the previous version, from the API's POST /models/compare. */
  changesUrl?: string;
};

/**
 * Projects are kept in code until the database is added (#53, #54).
 * Sample models and their licences are listed in docs/IMAGE-SOURCES.md.
 */
const projects: Project[] = [
  {
    id: "sample-building",
    name: "Sample building",
    description:
      "A small buildingSMART sample with architecture, structure and HVAC models. Loads straight from this app.",
    models: [
      { name: "Architecture", url: "/samples/building-architecture.ifc" },
      { name: "Structure", url: "/samples/building-structural.ifc" },
      { name: "HVAC", url: "/samples/building-hvac.ifc" },
    ],
    clashesUrl: "/samples/clashes.json",
  },
  {
    id: "sample-building-v2",
    name: "Sample building, version 2",
    description:
      "The same house after a design change: the kitchen moved, the plumbing wall removed and a garden wall added. Shows what changed since version 1.",
    models: [
      { name: "Architecture", url: "/samples/building-architecture-v2.ifc" },
      { name: "Structure", url: "/samples/building-structural.ifc" },
      { name: "HVAC", url: "/samples/building-hvac.ifc" },
      // Hidden; shows the objects version 2 removed.
      {
        name: "Architecture (previous)",
        url: "/samples/building-architecture.ifc",
        previousOf: "Architecture",
      },
    ],
    changesUrl: "/samples/changes.json",
  },
  {
    id: "duplex-demo",
    name: "Duplex demo",
    description:
      "A two-family house with architecture, structure and building services. Its prepared model and clash results will load from cloud storage (#78).",
    models: [],
  },
];

export function listProjects(): Project[] {
  return projects;
}

export function getProject(id: string): Project | undefined {
  return projects.find((project) => project.id === id);
}
