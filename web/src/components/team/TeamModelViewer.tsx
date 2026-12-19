"use client";

import { useCallback, useEffect, useState } from "react";
import { ModelFrame } from "@/components/viewer/ModelFrame";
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
    /** The system whose newest version was uploaded last, if it has an earlier one. */
    changedSystem: string | null;
  } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    (async () => {
      const project = await api.project(slug);
      const versions = await api.versions(slug);
      const latest = latestVersions(versions);
      const changed = latest
        .filter((v) => v.version > 1)
        .sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at))[0];
      // Links work for 5 minutes, which is enough to start the downloads.
      const models = await Promise.all(
        latest.map(async (v) => ({
          name: v.system,
          url: (await api.versionLink(slug, v.system, v.version)).url,
        })),
      );
      if (current)
        setLoaded({ project, models, changedSystem: changed?.system ?? null });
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

  const loadClashes = useCallback(
    (exact: boolean) => api.clashes(slug, exact),
    [api, slug],
  );
  const changedSystem = loaded?.changedSystem ?? null;
  const loadChanges = useCallback(
    async () => (changedSystem ? api.changes(slug, changedSystem) : null),
    [api, slug, changedSystem],
  );

  const message = problem
    ? problem
    : !loaded
      ? "Loading…"
      : loaded.models.length === 0
        ? "No models yet. Upload one on the project page."
        : null;

  return (
    <ModelFrame
      backHref={`/projects/${slug}`}
      backLabel={loaded?.project.name ?? "Project"}
      models={loaded?.models.map((m) => m.name)}
    >
      {message && <p className="p-4">{message}</p>}
      {loaded && loaded.models.length > 0 && (
        <ModelViewer
          models={loaded.models}
          project={{ slug, name: loaded.project.name }}
          loadClashes={loaded.models.length >= 2 ? loadClashes : undefined}
          loadChanges={loadChanges}
        />
      )}
    </ModelFrame>
  );
}
