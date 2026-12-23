import type { Project } from "@/lib/projects";
import { fact, ProjectCard } from "./ProjectCard";

export function ProjectList({ projects }: { projects: Project[] }) {
  if (projects.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-brand-300 p-6 text-center text-sm">
        No projects yet. Projects you create will be listed here.
      </p>
    );
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {projects.map((project) => (
        <li key={project.id}>
          <ProjectCard
            href={`/projects/${project.id}`}
            name={project.name}
            description={project.description}
            tag="Sample"
            facts={[
              fact(
                project.models.filter((model) => !model.previousOf).length,
                "system",
                "systems",
              ),
              // Every model file, earlier versions included.
              fact(project.models.length, "version", "versions"),
            ]}
          />
        </li>
      ))}
    </ul>
  );
}
