"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ApiError,
  PRIORITY_LABELS,
  STATUSES,
  STATUS_LABELS,
  type ApiProject,
  type FindingDetail,
  type FindingsApi,
  type FindingStatus,
} from "@/lib/findings-api";
import {
  findingLink,
  findingsCsv,
  reportFindings,
} from "@/lib/findings-report";
import { useKept } from "@/lib/kept";
import { useApi } from "@/lib/use-api";
import { ReportDraft } from "./ReportDraft";

type Loaded = { project: ApiProject; findings: FindingDetail[] };

const button =
  "rounded-md border border-brand-300 px-3 py-1.5 text-sm hover:bg-brand-50 dark:border-brand-500/50 dark:hover:bg-brand-900";

/** A printable list of the project's findings, with comments and links to 3D. */
const OPEN_STATUSES: FindingStatus[] = ["open", "in_progress"];
const ALL_STATUSES = new Set(["open", "in_progress", "resolved", "closed"]);
const isStatusList = (v: unknown): v is FindingStatus[] =>
  Array.isArray(v) && v.every((s) => ALL_STATUSES.has(s));

export function FindingsReport({
  slug,
  api: given,
}: {
  slug: string;
  api?: FindingsApi;
}) {
  const api = useApi(given);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [bcfError, setBcfError] = useState<string | null>(null);
  // The chosen statuses stay after a reload, for each project.
  const [statuses, setStatuses] = useKept(
    `report:${slug}:statuses`,
    OPEN_STATUSES,
    isStatusList,
  );

  useEffect(() => {
    let current = true;
    (async () => {
      const project = await api.project(slug);
      const list = await api.list(slug);
      const findings = await Promise.all(
        list.map((f) => api.get(slug, f.number)),
      );
      if (current) setLoaded({ project, findings });
    })().catch((e: unknown) => {
      if (!current) return;
      setSignedOut(e instanceof ApiError && e.problem === "signed-out");
      setProblem(
        e instanceof ApiError && e.problem === "signed-out"
          ? "You need to be signed in to see this report."
          : e instanceof ApiError && e.problem === "not-found"
            ? "This project does not exist, or you are not in its team."
            : e instanceof ApiError
              ? e.message
              : "Could not load the findings.",
      );
    });
    return () => {
      current = false;
    };
  }, [api, slug]);

  const shown = loaded
    ? (reportFindings(loaded.findings, statuses) as FindingDetail[])
    : [];

  function save(blob: Blob, extension: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}-findings-${new Date().toISOString().slice(0, 10)}.${extension}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadCsv() {
    const csv = findingsCsv(shown, window.location.origin, slug);
    save(new Blob([csv], { type: "text/csv;charset=utf-8" }), "csv");
  }

  async function downloadBcf() {
    setBcfError(null);
    try {
      save(await api.bcf(slug, statuses), "bcf");
    } catch (e) {
      setBcfError(
        e instanceof ApiError ? e.message : "Could not make the BCF file.",
      );
    }
  }

  return (
    <div className="flex flex-col gap-6 p-6 print:p-0">
      <div className="print:hidden">
        <Link
          href={`/projects/${slug}`}
          className="text-sm underline-offset-4 hover:underline"
        >
          ← {loaded?.project.name ?? "Project"}
        </Link>
      </div>
      <div>
        <h1 className="text-2xl font-semibold">Findings report</h1>
        {loaded && (
          <p className="mt-1 opacity-80">
            {loaded.project.name} · {new Date().toLocaleDateString()} ·{" "}
            {shown.length} of {loaded.findings.length} findings
          </p>
        )}
      </div>
      {problem && (
        <p>
          {problem}
          {signedOut && (
            <>
              {" "}
              <Link href="/sign-in" className="underline underline-offset-4">
                Sign in
              </Link>
            </>
          )}
        </p>
      )}
      {!loaded && !problem && <p className="opacity-70">Loading…</p>}
      {loaded && (
        <>
          <div className="flex flex-wrap items-center gap-4 print:hidden">
            <fieldset className="flex flex-wrap gap-3 text-sm">
              <legend className="sr-only">Statuses to include</legend>
              {STATUSES.map((s) => (
                <label key={s} className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={statuses.includes(s)}
                    onChange={(e) =>
                      setStatuses(
                        e.target.checked
                          ? [...statuses, s]
                          : statuses.filter((x) => x !== s),
                      )
                    }
                  />
                  {STATUS_LABELS[s]}
                </label>
              ))}
            </fieldset>
            <div className="flex gap-2">
              <button
                type="button"
                className={button}
                onClick={() => window.print()}
              >
                Print or save as PDF
              </button>
              <button
                type="button"
                className={button}
                onClick={downloadCsv}
                disabled={shown.length === 0}
              >
                Download CSV
              </button>
              <button
                type="button"
                className={button}
                onClick={() => void downloadBcf()}
                disabled={shown.length === 0}
                title="BCF 2.1, for Solibri, BIMcollab, Revit and other BIM tools"
              >
                Download BCF
              </button>
            </div>
            {bcfError && (
              <p
                role="alert"
                className="w-full text-sm text-red-700 dark:text-red-400"
              >
                {bcfError}
              </p>
            )}
          </div>
          <ReportDraft
            api={api}
            slug={slug}
            findings={shown.map((f) => f.number)}
          />
          {shown.length === 0 ? (
            loaded?.findings.length === 0 ? (
              <p className="opacity-70">
                This project has no findings yet. Add one from the 3D view or a
                drawing.
              </p>
            ) : (
              <p className="opacity-70">
                No findings with the chosen statuses.
                <span className="print:hidden">
                  {" "}
                  Tick more statuses above to see them.
                </span>
              </p>
            )
          ) : (
            <ol className="flex flex-col gap-4">
              {shown.map((f) => (
                <li
                  key={f.number}
                  className="break-inside-avoid rounded-lg border border-brand-100 p-4 dark:border-brand-900"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-semibold">
                      #{f.number} {f.title}
                    </h2>
                    <span className="text-sm">
                      {STATUS_LABELS[f.status]} · {PRIORITY_LABELS[f.priority]}{" "}
                      priority
                    </span>
                  </div>
                  {f.description && (
                    <p className="mt-1 text-sm whitespace-pre-line">
                      {f.description}
                    </p>
                  )}
                  <p className="mt-2 text-xs opacity-70">
                    {f.objects
                      .map((o) => `${o.system} ${o.ifc_class} ${o.guid}`)
                      .join(" · ")}
                  </p>
                  <p className="text-xs opacity-70">
                    Made by {f.created_by} on{" "}
                    {new Date(f.created_at).toLocaleDateString()}
                    {f.assignee && ` · Responsible: ${f.assignee}`}
                    {f.due_date && ` · Due ${f.due_date}`}
                  </p>
                  {f.comments.length > 0 && (
                    <ul className="mt-2 flex flex-col gap-1 text-sm">
                      {f.comments.map((c, i) => (
                        <li key={i}>
                          <span className="font-medium">{c.author}:</span>{" "}
                          {c.body}
                        </li>
                      ))}
                    </ul>
                  )}
                  <a
                    href={findingLink("", slug, f.number)}
                    className="mt-2 inline-block text-sm underline print:hidden"
                  >
                    Show in 3D
                  </a>
                  <span className="hidden text-xs print:block">
                    {findingLink(
                      typeof window === "undefined"
                        ? ""
                        : window.location.origin,
                      slug,
                      f.number,
                    )}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </div>
  );
}
