import Link from "next/link";
import type { Project } from "@/lib/projects";
import { TeamSection } from "./TeamSection";

const sections = [
  {
    id: "model",
    title: "3D model",
    empty: "No model yet.",
  },
  {
    id: "clashes",
    title: "Clashes",
    empty: "No clash results yet. Clash checks will be listed here.",
  },
  {
    id: "versions",
    title: "Model versions",
    empty:
      "No versions yet. Uploaded versions and their changes will be listed here.",
  },
  {
    id: "findings",
    title: "Findings",
    empty: "No findings yet. Issues created from clashes will be tracked here.",
  },
];

export function ProjectOverview({
  project,
  showTeam = false,
}: {
  project: Project;
  /** Shows the team, from the API. Only when sign-in is set up. */
  showTeam?: boolean;
}) {
  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <Link
          href="/projects"
          className="text-sm underline-offset-4 hover:underline"
        >
          ← All projects
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">{project.name}</h1>
        <p className="mt-1 max-w-2xl opacity-80">{project.description}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {sections.map((section) => (
          <section
            key={section.id}
            aria-labelledby={`section-${section.id}`}
            className="rounded-lg border border-brand-100 p-4 dark:border-brand-900"
          >
            <h2 id={`section-${section.id}`} className="font-semibold">
              {section.title}
            </h2>
            {section.id === "model" && project.models.length > 0 ? (
              <Link
                href={`/projects/${project.id}/model`}
                className="mt-3 inline-block rounded-md bg-brand-900 px-3 py-2 text-sm font-medium text-white hover:bg-brand-900/90"
              >
                Open 3D model
              </Link>
            ) : section.id === "findings" && showTeam ? (
              <Link
                href={`/projects/${project.id}/report`}
                className="mt-3 inline-block text-sm underline underline-offset-4"
              >
                Findings report
              </Link>
            ) : (
              <p className="mt-2 text-sm opacity-70">{section.empty}</p>
            )}
          </section>
        ))}
        {showTeam && <TeamSection slug={project.id} />}
      </div>
    </div>
  );
}
