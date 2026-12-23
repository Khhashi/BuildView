import type { Metadata } from "next";
import Link from "next/link";
import { ProjectList } from "@/components/projects/ProjectList";
import { TeamProjects } from "@/components/team/TeamProjects";
import { signInProviders } from "@/lib/auth";
import { listProjects } from "@/lib/projects";

export const metadata: Metadata = { title: "Projects" };

export default function ProjectsPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 p-6">
      <header className="max-w-3xl">
        <p className="text-sm font-medium text-brand-900 dark:text-brand-300">
          Your building, your project
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Start with your own building
        </h1>
        <p className="mt-3 text-base leading-7 text-slate-600 dark:text-slate-300">
          Bring your building model into BuildView to inspect it in 3D and
          review how the different building systems fit together. The sample
          houses below are only examples.
        </p>
      </header>

      <section
        aria-labelledby="own-model-heading"
        className="rounded-xl border border-brand-100 bg-brand-50/70 p-5 sm:p-6 dark:border-brand-900 dark:bg-brand-900/30"
      >
        <div className="max-w-2xl">
          <h2 id="own-model-heading" className="text-xl font-semibold">
            Use your own model
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
            You can open IFC model files from your computer now. For a PDF, PNG
            or JPEG floor plan, add it to a team project and trace its walls to
            get a simple 3D model. Automatic conversion is not available yet.
            {signInProviders().length === 0 &&
              " Team projects need sign-in, which is not set up on this site yet."}
          </p>
          <Link
            href="/viewer"
            className="mt-5 inline-flex rounded-md bg-brand-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-900/90"
          >
            Open your IFC files
          </Link>
        </div>
      </section>

      {signInProviders().length > 0 && <TeamProjects />}

      <section
        aria-labelledby="sample-projects-heading"
        className="flex flex-col gap-3"
      >
        <div>
          <h2 id="sample-projects-heading" className="text-xl font-semibold">
            Explore sample projects
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            These example buildings show how model review and version comparison
            work.
          </p>
        </div>
        <ProjectList
          projects={listProjects().filter(
            (project) => project.models.length > 0,
          )}
        />
      </section>
    </div>
  );
}
