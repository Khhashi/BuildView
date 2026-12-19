import Link from "next/link";
import type { Project } from "@/lib/projects";
import { TeamSection } from "./TeamSection";

const card =
  "rounded-lg border border-brand-100 bg-white p-5 dark:border-brand-900 dark:bg-brand-900/20";
const link =
  "mt-3 inline-block text-sm font-medium underline underline-offset-4";

/**
 * A sample project: the model first, then only the parts this project has,
 * each with a way to get there.
 */
export function ProjectOverview({
  project,
  showTeam = false,
}: {
  project: Project;
  /** Shows findings and the team, from the API. Only when sign-in is set up. */
  showTeam?: boolean;
}) {
  const modelHref = `/projects/${project.id}/model`;
  // The previous version of a system is only used to show removed objects.
  const systems = project.models
    .filter((model) => !model.previousOf)
    .map((model) => model.name);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6">
      <div>
        <Link
          href="/projects"
          className="text-sm underline-offset-4 hover:underline"
        >
          ← All projects
        </Link>
        <h1 className="mt-2 text-3xl font-semibold">{project.name}</h1>
        <p className="mt-1 max-w-2xl text-slate-600 dark:text-slate-300">
          {project.description}
        </p>
      </div>

      <section aria-labelledby="section-model" className={card}>
        <h2 id="section-model" className="text-lg font-semibold">
          3D model
        </h2>
        {systems.length > 0 ? (
          <>
            <ul className="mt-2 flex flex-wrap gap-2 text-sm">
              {systems.map((system) => (
                <li
                  key={system}
                  className="rounded-full bg-brand-50 px-2.5 py-0.5 dark:bg-brand-900/50"
                >
                  {system}
                </li>
              ))}
            </ul>
            <Link
              href={modelHref}
              className="mt-4 inline-block rounded-md bg-brand-900 px-4 py-2 font-medium text-white hover:bg-brand-900/90"
            >
              Open 3D model
            </Link>
          </>
        ) : (
          <p className="mt-2 text-sm">
            This project has no model yet. Try one of the other{" "}
            <Link href="/projects" className="underline underline-offset-4">
              sample projects
            </Link>
            .
          </p>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {project.clashesUrl && (
          <section aria-labelledby="section-clashes" className={card}>
            <h2 id="section-clashes" className="font-semibold">
              Clashes
            </h2>
            <p className="mt-1 text-sm">
              Checked between {systems.join(", ")}. Go through them in the 3D
              model, one by one.
            </p>
            <Link href={modelHref} className={link}>
              Show clashes
            </Link>
          </section>
        )}
        {project.changesUrl && (
          <section aria-labelledby="section-changes" className={card}>
            <h2 id="section-changes" className="font-semibold">
              Changes
            </h2>
            <p className="mt-1 text-sm">
              What was added, changed or removed since the previous version.
            </p>
            <Link href={modelHref} className={link}>
              Show changes
            </Link>
          </section>
        )}
        {showTeam && (
          <section aria-labelledby="section-findings" className={card}>
            <h2 id="section-findings" className="font-semibold">
              Findings
            </h2>
            <p className="mt-1 text-sm">
              Problems the team has marked in the model, with who fixes them and
              by when.
            </p>
            <Link href={`/projects/${project.id}/report`} className={link}>
              Findings report
            </Link>
          </section>
        )}
        {showTeam && <TeamSection slug={project.id} />}
      </div>
    </div>
  );
}
