"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ApiError,
  type ApiProject,
  type FindingsApi,
} from "@/lib/findings-api";
import { fact, ProjectCard } from "@/components/projects/ProjectCard";
import { useApi } from "@/lib/use-api";

/** Projects the signed-in person is a member of, and a form to start one. */
export function TeamProjects({ api: given }: { api?: FindingsApi }) {
  const api = useApi(given);
  const router = useRouter();
  const [projects, setProjects] = useState<ApiProject[] | null>(null);
  const [problem, setProblem] = useState<ApiError | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    api
      .myProjects()
      .then((list) => current && setProjects(list))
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
  }, [api]);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const made = await api.createNamedProject(name.trim());
      router.push(`/projects/${made.slug}`);
    } catch (e) {
      setError(
        e instanceof ApiError && e.problem === "taken"
          ? "That name is taken. Try another one."
          : e instanceof ApiError
            ? e.message
            : "Something went wrong. Try again.",
      );
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="team-projects" className="flex flex-col gap-3">
      <h2 id="team-projects" className="text-lg font-semibold">
        Your team projects
      </h2>
      {problem?.problem === "signed-out" && (
        <p className="text-sm opacity-80">
          <Link href="/sign-in" className="underline">
            Sign in
          </Link>{" "}
          to see your team projects and upload your own models.
        </p>
      )}
      {problem && problem.problem !== "signed-out" && (
        <p className="text-sm opacity-80">{problem.message}</p>
      )}
      {projects && projects.length === 0 && (
        <p className="text-sm opacity-70">
          You are not in any team project yet. Name a project below to start
          one, or ask a project owner to add you.
        </p>
      )}
      {projects && projects.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {projects.map((p) => (
            <li key={p.slug}>
              <ProjectCard
                heading="h3"
                href={`/projects/${p.slug}`}
                name={p.name}
                description={p.description}
                tag={p.role}
                facts={[
                  fact(p.systems ?? 0, "system", "systems"),
                  fact(p.versions ?? 0, "version", "versions"),
                  fact(p.open_findings ?? 0, "open finding", "open findings"),
                ]}
              />
            </li>
          ))}
        </ul>
      )}
      {projects && (
        <form
          className="flex flex-wrap gap-2 text-sm"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) void create();
          }}
        >
          <input
            aria-label="Project name"
            placeholder="New project name"
            required
            maxLength={200}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-w-0 flex-1 rounded-md border border-brand-300 bg-transparent px-2 py-1.5 sm:max-w-xs dark:border-brand-500/50"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-md bg-brand-900 px-3 py-1.5 font-medium text-white hover:bg-brand-900/90 disabled:opacity-60"
          >
            Start project
          </button>
          {error && (
            <p role="alert" className="w-full text-red-700 dark:text-red-400">
              {error}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
