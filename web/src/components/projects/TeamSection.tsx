"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiToken } from "@/lib/auth-client";
import { apiUrl } from "@/lib/env";
import {
  ApiError,
  findingsApi,
  ROLE_LABELS,
  ROLES,
  type ApiProject,
  type FindingsApi,
  type ProjectMember,
  type Role,
} from "@/lib/findings-api";

type State =
  | { kind: "loading" }
  | { kind: "problem"; error: ApiError }
  | { kind: "ready"; project: ApiProject; members: ProjectMember[] };

const input =
  "rounded-md border border-brand-300 bg-transparent px-2 py-1.5 dark:border-brand-500/50";
const button =
  "rounded-md border border-brand-300 px-3 py-1.5 hover:bg-brand-50 disabled:opacity-60 dark:border-brand-500/50 dark:hover:bg-brand-900";

/** Who works on the project. Owners add people by email and change their roles. */
export function TeamSection({
  slug,
  api: given,
}: {
  slug: string;
  api?: FindingsApi;
}) {
  const api = useMemo(
    () => given ?? findingsApi({ baseUrl: apiUrl(), getToken: apiToken }),
    [given],
  );
  const [state, setState] = useState<State>({ kind: "loading" });
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("editor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const project = await api.project(slug);
      setState({ kind: "ready", project, members: await api.members(slug) });
    } catch (e) {
      setState({
        kind: "problem",
        error:
          e instanceof ApiError
            ? e
            : new ApiError("offline", "Something went wrong."),
      });
    }
  }, [api, slug]);

  useEffect(() => {
    void (async () => load())();
  }, [load]);

  async function change(run: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await run();
      await load();
      return true;
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "Something went wrong. Try again.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="section-team"
      className="rounded-lg border border-brand-100 p-4 dark:border-brand-900"
    >
      <h2 id="section-team" className="font-semibold">
        Team
      </h2>
      {state.kind === "loading" && (
        <p className="mt-2 text-sm opacity-70">Loading…</p>
      )}
      {state.kind === "problem" && (
        <p className="mt-2 text-sm opacity-80">
          {state.error.problem === "signed-out" ? (
            <>
              <Link href="/sign-in" className="underline">
                Sign in
              </Link>{" "}
              to see who works on this project.
            </>
          ) : state.error.problem === "not-found" ? (
            "You are not in this project's team. Open the 3D model to start one, or ask an owner to add you."
          ) : (
            state.error.message
          )}
        </p>
      )}
      {state.kind === "ready" && (
        <>
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {state.members.map((member) => (
              <li
                key={member.email}
                className="flex flex-wrap items-center gap-2"
              >
                <span className="min-w-0 flex-1 truncate">{member.email}</span>
                {state.project.role === "owner" ? (
                  <>
                    <select
                      aria-label={`Role of ${member.email}`}
                      className={input}
                      value={member.role}
                      disabled={busy}
                      onChange={(e) =>
                        void change(() =>
                          api.setMember(
                            slug,
                            member.email,
                            e.target.value as Role,
                          ),
                        )
                      }
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABELS[r]}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className={button}
                      disabled={busy}
                      aria-label={`Remove ${member.email}`}
                      onClick={() =>
                        void change(() => api.removeMember(slug, member.email))
                      }
                    >
                      Remove
                    </button>
                  </>
                ) : (
                  <span className="opacity-70">{ROLE_LABELS[member.role]}</span>
                )}
              </li>
            ))}
          </ul>
          {state.project.role === "owner" && (
            <form
              className="mt-4 flex flex-wrap gap-2 text-sm"
              onSubmit={(e) => {
                e.preventDefault();
                void change(() => api.setMember(slug, email.trim(), role)).then(
                  (ok) => ok && setEmail(""),
                );
              }}
            >
              <input
                type="email"
                required
                aria-label="Email address"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`${input} min-w-0 flex-1`}
              />
              <select
                aria-label="Role"
                className={input}
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
              <button type="submit" className={button} disabled={busy}>
                Add
              </button>
            </form>
          )}
          {state.project.role === "owner" && (
            <p className="mt-2 text-xs opacity-70">
              People sign in with the Microsoft or Google account for this email
              address.
            </p>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </section>
  );
}
