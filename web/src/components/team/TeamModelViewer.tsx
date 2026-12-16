"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ModelViewer from "@/components/viewer/ModelViewer";
import type { ModelSource } from "@/components/viewer/engine";
import { ApiError, latestVersions, type ApiProject } from "@/lib/findings-api";
import { useApi } from "@/lib/use-api";

/** The newest uploaded version of each building system, together in 3D. */
export function TeamModelViewer({ slug }: { slug: string }) {
  const api = useApi();
  const [loaded, setLoaded] = useState<{
    project: ApiProject;
    models: ModelSource[];
  } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    (async () => {
      const project = await api.project(slug);
      const latest = latestVersions(await api.versions(slug));
      // Links work for 5 minutes, which is enough to start the downloads.
      const models = await Promise.all(
        latest.map(async (v) => ({
          name: v.system,
          url: (await api.versionLink(slug, v.system, v.version)).url,
        })),
      );
      if (current) setLoaded({ project, models });
    })().catch((e: unknown) => {
      if (!current) return;
      setProblem(
        e instanceof ApiError && e.problem === "not-found"
          ? "This project does not exist, or you are not in its team."
          : e instanceof ApiError && e.problem === "signed-out"
            ? "Sign in to open this model."
            : e instanceof ApiError
              ? e.message
              : "Could not load the model.",
      );
    });
    return () => {
      current = false;
    };
  }, [api, slug]);

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
      <div>
        <Link
          href={`/projects/${slug}`}
          className="text-sm underline-offset-4 hover:underline"
        >
          ← {loaded?.project.name ?? "Project"}
        </Link>
        <h1 className="mt-1 text-xl font-semibold">3D model</h1>
        {loaded && (
          <p className="text-sm opacity-80">
            {loaded.models.map((m) => m.name).join(", ")}
          </p>
        )}
      </div>
      {problem && <p>{problem}</p>}
      {!loaded && !problem && <p className="opacity-70">Loading…</p>}
      {loaded && loaded.models.length === 0 && (
        <p>No models yet. Upload one on the project page.</p>
      )}
      {loaded && loaded.models.length > 0 && (
        <ModelViewer
          models={loaded.models}
          project={{ slug, name: loaded.project.name }}
        />
      )}
    </div>
  );
}
