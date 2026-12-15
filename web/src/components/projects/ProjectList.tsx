import Link from "next/link";
import type { Project } from "@/lib/projects";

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
          <Link
            href={`/projects/${project.id}`}
            className="block h-full rounded-lg border border-brand-100 p-4 transition-colors hover:border-brand-500 dark:border-brand-900"
          >
            <h2 className="font-semibold text-brand-900 dark:text-brand-100">
              {project.name}
            </h2>
            <p className="mt-1 text-sm opacity-80">{project.description}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
