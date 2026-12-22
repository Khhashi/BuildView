"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { TeamSection } from "@/components/projects/TeamSection";
import {
  ApiError,
  type ApiProject,
  type ModelVersion,
} from "@/lib/findings-api";
import { useApi } from "@/lib/use-api";
import { DeleteProject } from "./DeleteProject";
import { ModelVersions } from "./ModelVersions";
import { ProjectDrawings } from "./ProjectDrawings";

/** A project made in BuildView (not a built-in sample), loaded from the API. */
export function TeamProjectPage({ slug }: { slug: string }) {
  const api = useApi();
  const [project, setProject] = useState<ApiProject | null>(null);
  const [problem, setProblem] = useState<ApiError | null>(null);
  const [hasModels, setHasModels] = useState(false);
  // Stable, so ModelVersions does not load again on every render.
  const onVersions = useCallback(
    (list: ModelVersion[]) => setHasModels(list.length > 0),
    [],
  );

  useEffect(() => {
    let current = true;
    api
      .project(slug)
      .then((p) => current && setProject(p))
      .catch(
        (e: unknown) =>
          current &&
          setProblem(
            e instanceof ApiError
              ? e
              : new ApiError("offline", "Something went wrong."),
          ),
      );
    return () => {
      current = false;
    };
  }, [api, slug]);

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <Link
          href="/projects"
          className="text-sm underline-offset-4 hover:underline"
        >
          ← All projects
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">
          {project?.name ?? "Project"}
        </h1>
        {project?.description && (
          <p className="mt-1 max-w-2xl opacity-80">{project.description}</p>
        )}
      </div>
      {!project && !problem && <p className="opacity-70">Loading…</p>}
      {problem && (
        <p>
          {problem.problem === "signed-out" ? (
            <>
              <Link href="/sign-in" className="underline">
                Sign in
              </Link>{" "}
              to open this project.
            </>
          ) : problem.problem === "not-found" ? (
            "This project does not exist, or you are not in its team. Ask an owner to add you."
          ) : (
            problem.message
          )}
        </p>
      )}
      {project && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section
            aria-labelledby="section-model"
            className="rounded-lg border border-brand-100 p-4 dark:border-brand-900"
          >
            <h2 id="section-model" className="font-semibold">
              3D model
            </h2>
            {hasModels ? (
              <Link
                href={`/projects/${slug}/model`}
                className="mt-3 inline-block rounded-md bg-brand-900 px-3 py-2 text-sm font-medium text-white hover:bg-brand-900/90"
              >
                Open 3D model
              </Link>
            ) : (
              <p className="mt-2 text-sm opacity-70">
                Upload a model to see it in 3D.
              </p>
            )}
          </section>
          <ModelVersions
            slug={slug}
            api={api}
            canUpload={project.role !== "viewer"}
            onChange={onVersions}
          />
          <ProjectDrawings
            slug={slug}
            api={api}
            canUpload={project.role !== "viewer"}
          />
          <section
            aria-labelledby="section-findings"
            className="rounded-lg border border-brand-100 p-4 dark:border-brand-900"
          >
            <h2 id="section-findings" className="font-semibold">
              Findings
            </h2>
            <p className="mt-2 text-sm opacity-70">
              Make findings from clashes and changes in the 3D model.
            </p>
            <Link
              href={`/projects/${slug}/report`}
              className="mt-3 inline-block text-sm underline underline-offset-4"
            >
              Findings report
            </Link>
          </section>
          <TeamSection slug={slug} api={api} />
          {project.role === "owner" && <DeleteProject slug={slug} api={api} />}
        </div>
      )}
    </div>
  );
}
