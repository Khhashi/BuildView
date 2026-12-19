"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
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
    /** Hidden earlier versions, only used to show removed objects. */
    previous: ModelSource[];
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
      // The version before the newest change, hidden, to show removed objects.
      // Its link is fetched just before its download, which comes last, and
      // its name must not clash with a current system's.
      let previousName = changed ? `${changed.system} (previous)` : "";
      while (latest.some((v) => v.system === previousName))
        previousName += " (previous)";
      const previous: ModelSource[] = changed
        ? [
            {
              name: previousName,
              url: "",
              freshUrl: async () =>
                (
                  await api.versionLink(
                    slug,
                    changed.system,
                    changed.version - 1,
                  )
                ).url,
              previousOf: changed.system,
            },
          ]
        : [];
      if (current)
        setLoaded({
          project,
          models,
          previous,
          changedSystem: changed?.system ?? null,
        });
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
  // One array per load: the viewer loads its models again when this changes.
  const viewerModels = useMemo(
    () => (loaded ? [...loaded.models, ...loaded.previous] : []),
    [loaded],
  );
  const loadChanges = useCallback(
    async () => (changedSystem ? api.changes(slug, changedSystem) : null),
    [api, slug, changedSystem],
  );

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
          models={viewerModels}
          project={{ slug, name: loaded.project.name }}
          loadClashes={loaded.models.length >= 2 ? loadClashes : undefined}
          loadChanges={loadChanges}
        />
      )}
    </div>
  );
}
